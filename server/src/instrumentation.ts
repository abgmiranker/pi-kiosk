export async function register() {
  // Only run in the Node.js runtime, not in the Edge runtime
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { initMqttServer } = await import('./lib/mqtt-server')
    await initMqttServer()
  }
}
