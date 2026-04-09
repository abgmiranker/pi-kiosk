import { spawn, type ChildProcess } from 'child_process'

let chromiumProcess: ChildProcess | null = null
let currentUrl: string | null = null
let restartEnabled = true

const CHROMIUM_BINARY =
  process.env.CHROMIUM_BIN ??
  (process.platform === 'linux' ? 'chromium-browser' : 'chromium')

const KIOSK_FLAGS = [
  '--kiosk',
  '--noerrdialogs',
  '--disable-infobars',
  '--disable-session-crashed-bubble',
  '--disable-features=TranslateUI',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-pinch',
  '--overscroll-history-navigation=0',
]

export function getCurrentUrl(): string | null {
  return currentUrl
}

export function launch(url: string): void {
  currentUrl = url
  _spawn(url)
}

export function reload(url: string): void {
  currentUrl = url
  if (chromiumProcess) {
    console.log('[chromium] Reloading with new URL:', url)
    chromiumProcess.kill('SIGTERM')
    // The exit handler below will re-launch with the updated currentUrl
  } else {
    _spawn(url)
  }
}

export function stop(): void {
  restartEnabled = false
  chromiumProcess?.kill('SIGTERM')
  chromiumProcess = null
}

function _spawn(url: string): void {
  if (chromiumProcess) {
    chromiumProcess.kill('SIGTERM')
    chromiumProcess = null
  }

  console.log('[chromium] Launching', CHROMIUM_BINARY, 'at', url)

  chromiumProcess = spawn(CHROMIUM_BINARY, [...KIOSK_FLAGS, url], {
    stdio: 'ignore',
    detached: false,
  })

  chromiumProcess.on('exit', (code, signal) => {
    console.log(`[chromium] Exited (code=${code}, signal=${signal})`)
    chromiumProcess = null

    if (restartEnabled && currentUrl) {
      console.log('[chromium] Restarting in 3s…')
      setTimeout(() => {
        if (restartEnabled && currentUrl) _spawn(currentUrl)
      }, 3_000)
    }
  })

  chromiumProcess.on('error', (err) => {
    console.error('[chromium] Spawn error:', err.message)
    chromiumProcess = null
  })
}
