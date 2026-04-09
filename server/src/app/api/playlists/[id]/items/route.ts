import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

/** Add a content item to the playlist */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { contentItemId, durationSeconds } = (await req.json()) as {
    contentItemId: string
    durationSeconds?: number
  }

  if (!contentItemId) return NextResponse.json({ error: 'contentItemId required' }, { status: 400 })

  // Determine next order value
  const last = await prisma.playlistItem.findFirst({
    where: { playlistId: id },
    orderBy: { order: 'desc' },
  })
  const nextOrder = (last?.order ?? -1) + 1

  const item = await prisma.playlistItem.create({
    data: {
      playlistId: id,
      contentItemId,
      durationSeconds: durationSeconds ?? 10,
      order: nextOrder,
    },
    include: { contentItem: true },
  })

  return NextResponse.json(item)
}

/** Replace all items (used for reordering or bulk duration update) */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await params // consume params to satisfy Next.js
  const items = (await req.json()) as Array<{
    id: string
    durationSeconds: number
    order: number
  }>

  await prisma.$transaction(
    items.map((item) =>
      prisma.playlistItem.update({
        where: { id: item.id },
        data: { durationSeconds: item.durationSeconds, order: item.order },
      }),
    ),
  )

  return NextResponse.json({ ok: true })
}

/** Remove a single playlist item */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { itemId } = (await req.json()) as { itemId: string }
  if (!itemId) return NextResponse.json({ error: 'itemId required' }, { status: 400 })

  await prisma.playlistItem.delete({ where: { id: itemId, playlistId: id } })
  return NextResponse.json({ ok: true })
}
