import { prisma } from '@/lib/db'
import { resolveContentUrl } from '@/lib/content'
import type { ContentUpdatePayload } from '@/types'
import DisplayClient from './DisplayClient'

interface Props {
  params: Promise<{ deviceId: string }>
}

export default async function DisplayPage({ params }: Props) {
  const { deviceId } = await params
  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? ''
  const mqttWsUrl = process.env.NEXT_PUBLIC_MQTT_WS_URL ?? ''

  // Fetch the current assigned playlist to render immediately without waiting for MQTT
  const device = await prisma.device.findUnique({
    where: { id: deviceId },
    include: {
      assignedPlaylist: {
        include: {
          items: {
            include: { contentItem: true },
            orderBy: { order: 'asc' },
          },
        },
      },
    },
  })

  let initialPayload: ContentUpdatePayload | null = null

  if (device?.assignedPlaylist) {
    initialPayload = {
      playlistId: device.assignedPlaylist.id,
      playlistName: device.assignedPlaylist.name,
      items: device.assignedPlaylist.items.map((item) => ({
        id: item.id,
        type: item.contentItem.type as 'image' | 'spa',
        url: resolveContentUrl(item.contentItem.type, item.contentItem.path, serverUrl),
        durationSeconds: item.durationSeconds,
      })),
    }
  }

  return (
    <DisplayClient
      deviceId={deviceId}
      mqttWsUrl={mqttWsUrl}
      initialPayload={initialPayload}
    />
  )
}
