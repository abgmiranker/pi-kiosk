import mqttLib, { type MqttClient } from 'mqtt'
import type { ContentUpdatePayload } from './types'
import { getNetworkInfo, getHostname, getOsInfo, reboot } from './system'
import { reload as chromiumReload } from './chromium'
import { cachePayload, getCachedPayload } from './cache'

let client: MqttClient | null = null
let deviceId: string
let heartbeatInterval: ReturnType<typeof setInterval> | null = null

export function initMqtt(id: string, brokerUrl: string): void {
  deviceId = id
  const { ip, mac } = getNetworkInfo()

  console.log(`[mqtt] Connecting to ${brokerUrl} as device ${deviceId}`)

  client = mqttLib.connect(brokerUrl, {
    clientId: `pi-kiosk-agent-${deviceId}`,
    reconnectPeriod: 5_000,
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD,
    clean: false,
    will: {
      // Last-will clears the registration so server knows we've gone offline
      topic: `kiosk/devices/${deviceId}/status/offline`,
      payload: JSON.stringify({ deviceId }),
      qos: 1,
      retain: false,
    },
  })

  client.on('connect', () => {
    console.log('[mqtt] Connected')

    // Publish registration with retain so the server gets it even after restart
    client!.publish(
      `kiosk/devices/${deviceId}/status/register`,
      JSON.stringify({
        hostname: getHostname(),
        ip,
        mac,
        os: getOsInfo(),
      }),
      { retain: true, qos: 1 },
    )

    // Subscribe to commands for this device
    client!.subscribe(`kiosk/devices/${deviceId}/command/#`, { qos: 1 }, (err) => {
      if (err) console.error('[mqtt] Subscribe error:', err.message)
    })

    // Start heartbeat
    if (heartbeatInterval) clearInterval(heartbeatInterval)
    heartbeatInterval = setInterval(publishHeartbeat, 30_000)
    publishHeartbeat()
  })

  client.on('message', (topic, message) => {
    const parts = topic.split('/')
    const command = parts[4]
    if (!command) return

    let payload: unknown
    try {
      payload = JSON.parse(message.toString())
    } catch {
      payload = {}
    }

    handleCommand(command, payload)
  })

  client.on('reconnect', () => console.log('[mqtt] Reconnecting…'))
  client.on('error', (err) => console.error('[mqtt] Error:', err.message))
  client.on('offline', () => console.warn('[mqtt] Offline'))
}

function publishHeartbeat(): void {
  client?.publish(
    `kiosk/devices/${deviceId}/status/heartbeat`,
    JSON.stringify({ timestamp: new Date().toISOString() }),
    { qos: 0 },
  )
}

function handleCommand(command: string, payload: unknown): void {
  switch (command) {
    case 'content-update': {
      const update = payload as ContentUpdatePayload
      console.log(`[mqtt] Content update received: playlist "${update.playlistName}" (${update.items.length} items)`)
      cachePayload(update)
      if (update.items.length > 0) {
        // Reload Chromium to the display page — it will pick up the update via its own MQTT subscription
        // We reload here too so Chromium is definitely showing our display URL (in case it crashed)
        const displayUrl = process.env.SERVER_URL + `/display/${deviceId}`
        chromiumReload(displayUrl)
      }
      break
    }

    case 'reboot': {
      console.log('[mqtt] Reboot command received')
      // Give MQTT a moment to acknowledge before rebooting
      setTimeout(reboot, 1_000)
      break
    }

    default:
      console.log('[mqtt] Unknown command:', command)
  }
}

export function shutdown(): void {
  if (heartbeatInterval) clearInterval(heartbeatInterval)
  client?.end(true)
}
