import os from 'os'
import { execSync } from 'child_process'

export interface NetworkInfo {
  ip: string
  mac: string
}

/**
 * Get the primary (non-loopback, non-internal) IPv4 address and MAC address.
 * Falls back to empty strings if nothing is found.
 */
export function getNetworkInfo(): NetworkInfo {
  const interfaces = os.networkInterfaces()

  for (const [, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        return { ip: addr.address, mac: addr.mac }
      }
    }
  }

  return { ip: '', mac: '' }
}

export function getHostname(): string {
  return os.hostname()
}

export function getOsInfo(): string {
  return `${os.type()} ${os.release()}`
}

/**
 * Issue a system reboot. This requires the pi-agent to be run as root
 * or have passwordless sudo for `reboot`.
 */
export function reboot(): void {
  console.log('[system] Rebooting…')
  try {
    execSync('sudo reboot', { stdio: 'ignore' })
  } catch (err) {
    console.error('[system] Reboot failed:', err)
  }
}
