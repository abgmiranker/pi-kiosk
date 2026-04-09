/**
 * Pi Kiosk Agent
 *
 * Reads config from environment variables (loaded via systemd EnvironmentFile
 * or a .env file when running in dev).
 *
 * Required env:
 *   MQTT_BROKER_URL  - e.g. mqtt://192.168.1.10:1883
 *   SERVER_URL       - e.g. http://192.168.1.100:3000
 *
 * Optional env:
 *   DEVICE_ID        - stable UUID for this device; auto-generated on first run
 *   CACHE_DIR        - directory for persisted state (default: /etc/pi-agent)
 *   CHROMIUM_BIN     - chromium binary name/path (default: chromium-browser)
 *   MQTT_USERNAME    - broker username
 *   MQTT_PASSWORD    - broker password
 */

// Load .env in development (fail silently if dotenv not installed or no .env)
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const dotenv = require('dotenv') as { config: (opts?: { path?: string }) => void }
  dotenv.config()
} catch {
  // dotenv not present in production — env vars come from systemd EnvironmentFile
}

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import { initMqtt, shutdown as mqttShutdown } from './mqtt'
import { launch as chromiumLaunch } from './chromium'

const CACHE_DIR = process.env.CACHE_DIR ?? '/etc/pi-agent'
const DEVICE_ID_FILE = join(CACHE_DIR, 'device-id')

// ─── Resolve stable device ID ─────────────────────────────────────────────────
function getOrCreateDeviceId(): string {
  if (process.env.DEVICE_ID) return process.env.DEVICE_ID

  mkdirSync(CACHE_DIR, { recursive: true })

  if (existsSync(DEVICE_ID_FILE)) {
    const stored = readFileSync(DEVICE_ID_FILE, 'utf8').trim()
    if (stored) return stored
  }

  const id = randomUUID()
  writeFileSync(DEVICE_ID_FILE, id, 'utf8')
  console.log(`[agent] Generated new device ID: ${id}`)
  return id
}

// ─── Main ─────────────────────────────────────────────────────────────────────
const deviceId = getOrCreateDeviceId()
const serverUrl = process.env.SERVER_URL
const mqttBrokerUrl = process.env.MQTT_BROKER_URL

if (!serverUrl) {
  console.error('[agent] SERVER_URL is required')
  process.exit(1)
}

if (!mqttBrokerUrl) {
  console.error('[agent] MQTT_BROKER_URL is required')
  process.exit(1)
}

const displayUrl = `${serverUrl}/display/${deviceId}`

console.log(`[agent] Device ID  : ${deviceId}`)
console.log(`[agent] Display URL: ${displayUrl}`)
console.log(`[agent] MQTT broker: ${mqttBrokerUrl}`)

// ─── Start Chromium ────────────────────────────────────────────────────────────
chromiumLaunch(displayUrl)

// ─── Connect to MQTT ──────────────────────────────────────────────────────────
initMqtt(deviceId, mqttBrokerUrl)

// ─── Graceful shutdown ────────────────────────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('[agent] SIGTERM received, shutting down')
  mqttShutdown()
  process.exit(0)
})

process.on('SIGINT', () => {
  console.log('[agent] SIGINT received, shutting down')
  mqttShutdown()
  process.exit(0)
})
