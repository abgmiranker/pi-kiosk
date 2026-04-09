import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { publishContentUpdate } from '@/lib/mqtt-server'
import { resolveContentUrl } from '@/lib/content'
import type { ContentUpdatePayload } from '@/types'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { playlistId } = (await req.json()) as { playlistId: string | null }

  const device = await prisma.device.update({
    where: { id },
    data: { assignedPlaylistId: playlistId },
  })

  if (!playlistId) {
    // Clear the retained content-update message by publishing empty retained payload
    publishContentUpdate(device.id, { playlistId: '', playlistName: '', items: [] })
    return NextResponse.json({ ok: true })
  }

  const playlist = await prisma.playlist.findUnique({
    where: { id: playlistId },
    include: {
      items: {
        include: { contentItem: true },
        orderBy: { order: 'asc' },
      },
    },
  })

  if (!playlist) return NextResponse.json({ error: 'Playlist not found' }, { status: 404 })

  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? ''

  const payload: ContentUpdatePayload = {
    playlistId: playlist.id,
    playlistName: playlist.name,
    items: playlist.items.map((item) => ({
      id: item.id,
      type: item.contentItem.type as 'image' | 'spa',
      url: resolveContentUrl(item.contentItem.type, item.contentItem.path, serverUrl),
      durationSeconds: item.durationSeconds,
    })),
  }

  publishContentUpdate(device.id, payload)
  return NextResponse.json({ ok: true })
}
