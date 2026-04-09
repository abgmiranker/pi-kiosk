import { NextResponse } from 'next/server'
import { prisma, isOnline } from '@/lib/db'
import type { DeviceDto } from '@/types'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const device = await prisma.device.findUnique({
    where: { id },
    include: { assignedPlaylist: { select: { id: true, name: true } } },
  })
  if (!device) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const dto: DeviceDto = {
    id: device.id,
    name: device.name,
    hostname: device.hostname,
    ipAddress: device.ipAddress,
    macAddress: device.macAddress,
    lastSeen: device.lastSeen?.toISOString() ?? null,
    status: isOnline(device.lastSeen) ? 'online' : 'offline',
    assignedPlaylistId: device.assignedPlaylistId,
    assignedPlaylistName: device.assignedPlaylist?.name ?? null,
    createdAt: device.createdAt.toISOString(),
  }
  return NextResponse.json(dto)
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json()
  const { name } = body as { name?: string }

  const updated = await prisma.device.update({
    where: { id },
    data: { ...(name ? { name } : {}) },
  })
  return NextResponse.json({ id: updated.id, name: updated.name })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await prisma.device.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
