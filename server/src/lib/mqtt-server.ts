import type { MqttClient } from 'mqtt'
import type { ContentUpdatePayload } from '@/types'

// Keep a single MQTT client alive for the lifetime of the Node.js process.
// The `global` guard prevents double-initialization under Next.js hot reload.
declare global {
  // eslint-disable-next-line no-var
  var _mqttClient: MqttClient | undefined
}

export function getMqttClient(): MqttClient | null {
  return global._mqttClient ?? null
}

export async function initMqttServer(): Promise<void> {
  if (global._mqttClient) return

  const brokerUrl = process.env.MQTT_BROKER_URL
  if (!brokerUrl) {
    console.warn('[MQTT] MQTT_BROKER_URL not set — MQTT disabled. Set it in .env to enable device communication.')
    return
  }

  // Dynamic import keeps mqtt out of the Edge runtime bundle
  const mqtt = await import('mqtt')
  const { prisma } = await import('./db')

  const client = mqtt.connect(brokerUrl, {
    clientId: `pi-kiosk-server-${Math.random().toString(16).substring(2, 10)}`,
    reconnectPeriod: 5_000,
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD,
    clean: true,
  })

  global._mqttClient = client

  client.on('connect', () => {
    console.log('[MQTT] Connected to broker at', brokerUrl)
    client.subscribe('kiosk/devices/+/status/#', { qos: 1 }, (err) => {
      if (err) console.error('[MQTT] Subscribe error:', err.message)
    })
  })

  client.on('message', async (topic, message) => {
    // Expected shapes:
    //   kiosk/devices/:deviceId/status/register
    //   kiosk/devices/:deviceId/status/heartbeat
    const parts = topic.split('/')
    if (parts.length < 5 || parts[0] !== 'kiosk' || parts[3] !== 'status') return

    const deviceId = parts[2]
    const event = parts[4]

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(message.toString())
    } catch {
      return
    }

    try {
      if (event === 'register') {
        await prisma.device.upsert({
          where: { id: deviceId },
          create: {
            id: deviceId,
            name: String(payload.hostname ?? deviceId),
            hostname: String(payload.hostname ?? deviceId),
            ipAddress: payload.ip ? String(payload.ip) : null,
            macAddress: payload.mac ? String(payload.mac) : null,
            lastSeen: new Date(),
          },
          update: {
            hostname: String(payload.hostname ?? deviceId),
            ipAddress: payload.ip ? String(payload.ip) : null,
            macAddress: payload.mac ? String(payload.mac) : null,
            lastSeen: new Date(),
          },
        })
        console.log(`[MQTT] Device registered: ${deviceId} (${payload.hostname})`)
      } else if (event === 'heartbeat') {
        await prisma.device.updateMany({
          where: { id: deviceId },
          data: { lastSeen: new Date() },
        })
      }
    } catch (err) {
      console.error('[MQTT] DB update error:', err)
    }
  })

  client.on('reconnect', () => console.log('[MQTT] Reconnecting…'))
  client.on('error', (err) => console.error('[MQTT] Error:', err.message))
  client.on('offline', () => console.warn('[MQTT] Client offline'))
}

export function publishContentUpdate(deviceId: string, payload: ContentUpdatePayload): void {
  const client = getMqttClient()
  if (!client?.connected) {
    console.warn('[MQTT] Cannot publish content-update: client not connected')
    return
  }
  client.publish(
    `kiosk/devices/${deviceId}/command/content-update`,
    JSON.stringify(payload),
    { retain: true, qos: 1 },
  )
}

export function publishReboot(deviceId: string): void {
  const client = getMqttClient()
  if (!client?.connected) {
    console.warn('[MQTT] Cannot publish reboot: client not connected')
    return
  }
  client.publish(
    `kiosk/devices/${deviceId}/command/reboot`,
    JSON.stringify({}),
    { retain: false, qos: 1 },
  )
}
