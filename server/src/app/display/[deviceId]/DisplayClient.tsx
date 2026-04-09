'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import type { ContentUpdatePayload } from '@/types'

interface Props {
  deviceId: string
  mqttWsUrl: string
  initialPayload: ContentUpdatePayload | null
}

interface PlaylistItem {
  id: string
  type: 'image' | 'spa'
  url: string
  durationSeconds: number
}

export default function DisplayClient({ deviceId, mqttWsUrl, initialPayload }: Props) {
  const [items, setItems] = useState<PlaylistItem[]>(initialPayload?.items ?? [])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [mqttStatus, setMqttStatus] = useState<'connecting' | 'connected' | 'error' | 'disabled'>('connecting')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  const advanceSlide = useCallback((count: number) => {
    setCurrentIndex((prev) => (prev + 1) % count)
  }, [])

  // Advance slides on a per-item timer
  useEffect(() => {
    if (items.length <= 1) return
    const item = items[currentIndex]
    if (!item) return
    clearTimer()
    // duration of 0 means display indefinitely
    if (item.durationSeconds <= 0) return
    timerRef.current = setTimeout(() => {
      advanceSlide(items.length)
    }, item.durationSeconds * 1000)
    return clearTimer
  }, [currentIndex, items, advanceSlide])

  // Connect to MQTT broker via WebSocket
  useEffect(() => {
    if (!mqttWsUrl) {
      setMqttStatus('disabled')
      return
    }

    let client: import('mqtt').MqttClient | null = null
    let mounted = true

    const connect = async () => {
      try {
        const mqtt = await import('mqtt')
        client = mqtt.connect(mqttWsUrl, {
          clientId: `pi-kiosk-display-${deviceId}-${Math.random().toString(16).substring(2, 8)}`,
          reconnectPeriod: 5_000,
          clean: true,
        })

        client.on('connect', () => {
          if (!mounted) return
          setMqttStatus('connected')
          const topic = `kiosk/devices/${deviceId}/command/content-update`
          client!.subscribe(topic, { qos: 1 }, (err) => {
            if (err) console.error('[Display MQTT] Subscribe error:', err.message)
          })
        })

        client.on('message', (_topic, message) => {
          if (!mounted) return
          try {
            const payload: ContentUpdatePayload = JSON.parse(message.toString())
            setItems(payload.items ?? [])
            setCurrentIndex(0)
          } catch (e) {
            console.error('[Display MQTT] Failed to parse message', e)
          }
        })

        client.on('error', (err) => {
          if (!mounted) return
          console.error('[Display MQTT] Error:', err.message)
          setMqttStatus('error')
        })

        client.on('reconnect', () => {
          if (!mounted) return
          setMqttStatus('connecting')
        })
      } catch (e) {
        if (mounted) setMqttStatus('error')
        console.error('[Display MQTT] Failed to load mqtt.js', e)
      }
    }

    connect()

    return () => {
      mounted = false
      client?.end(true)
    }
  }, [deviceId, mqttWsUrl])

  const currentItem = items[currentIndex]

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      {items.length === 0 ? (
        <IdleScreen deviceId={deviceId} />
      ) : currentItem?.type === 'image' ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={currentItem.id}
          src={currentItem.url}
          alt=""
          className="w-full h-full object-contain"
        />
      ) : (
        <iframe
          key={currentItem?.id}
          src={currentItem?.url}
          className="w-full h-full border-0"
          sandbox="allow-scripts allow-same-origin allow-forms"
          title="kiosk-content"
        />
      )}

      {/* Small status indicator — only visible when MQTT isn't connected */}
      {mqttStatus !== 'connected' && (
        <div className="absolute bottom-2 right-2 text-xs text-white/30">
          {mqttStatus === 'connecting' && 'Connecting…'}
          {mqttStatus === 'error' && 'MQTT error'}
          {mqttStatus === 'disabled' && 'MQTT disabled'}
        </div>
      )}
    </div>
  )
}

function IdleScreen({ deviceId }: { deviceId: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-gray-600 select-none">
      <svg
        className="w-20 h-20 mb-4 opacity-20"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1}
          d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
        />
      </svg>
      <p className="text-lg opacity-20">No content assigned</p>
      <p className="text-xs opacity-10 mt-1">{deviceId}</p>
    </div>
  )
}
