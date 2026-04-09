import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { resolveContentUrl } from '@/lib/content'
import type { PlaylistDto } from '@/types'

export const dynamic = 'force-dynamic'

export async function GET() {
  const playlists = await prisma.playlist.findMany({
    include: {
      items: {
        include: { contentItem: true },
        orderBy: { order: 'asc' },
      },
    },
    orderBy: { createdAt: 'asc' },
  })

  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? ''

  const dtos: PlaylistDto[] = playlists.map((p) => ({
    id: p.id,
    name: p.name,
    createdAt: p.createdAt.toISOString(),
    items: p.items.map((item) => ({
      id: item.id,
      contentItemId: item.contentItemId,
      durationSeconds: item.durationSeconds,
      order: item.order,
      contentItem: {
        id: item.contentItem.id,
        name: item.contentItem.name,
        type: item.contentItem.type as 'image' | 'spa',
        path: item.contentItem.path,
        url: resolveContentUrl(item.contentItem.type, item.contentItem.path, serverUrl),
        createdAt: item.contentItem.createdAt.toISOString(),
      },
    })),
  }))

  return NextResponse.json(dtos)
}

export async function POST(req: Request) {
  const { name } = (await req.json()) as { name: string }
  if (!name?.trim()) return NextResponse.json({ error: 'name is required' }, { status: 400 })

  const playlist = await prisma.playlist.create({ data: { name: name.trim() } })
  return NextResponse.json({ id: playlist.id, name: playlist.name, items: [], createdAt: playlist.createdAt.toISOString() })
}
