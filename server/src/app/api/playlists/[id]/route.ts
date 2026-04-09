import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { resolveContentUrl } from '@/lib/content'
import type { PlaylistDto } from '@/types'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const playlist = await prisma.playlist.findUnique({
    where: { id },
    include: {
      items: {
        include: { contentItem: true },
        orderBy: { order: 'asc' },
      },
    },
  })
  if (!playlist) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? ''

  const dto: PlaylistDto = {
    id: playlist.id,
    name: playlist.name,
    createdAt: playlist.createdAt.toISOString(),
    items: playlist.items.map((item) => ({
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
  }

  return NextResponse.json(dto)
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { name } = (await req.json()) as { name?: string }
  const updated = await prisma.playlist.update({
    where: { id },
    data: { ...(name ? { name } : {}) },
  })
  return NextResponse.json({ id: updated.id, name: updated.name })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await prisma.playlist.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
