import { NextResponse } from 'next/server'
import { prisma, isOnline } from '@/lib/db'
import type { DeviceDto } from '@/types'

export const dynamic = 'force-dynamic'

export async function GET() {
  const devices = await prisma.device.findMany({
    include: { assignedPlaylist: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  })

  const dtos: DeviceDto[] = devices.map((d) => ({
    id: d.id,
    name: d.name,
    hostname: d.hostname,
    ipAddress: d.ipAddress,
    macAddress: d.macAddress,
    lastSeen: d.lastSeen?.toISOString() ?? null,
    status: isOnline(d.lastSeen) ? 'online' : 'offline',
    assignedPlaylistId: d.assignedPlaylistId,
    assignedPlaylistName: d.assignedPlaylist?.name ?? null,
    createdAt: d.createdAt.toISOString(),
  }))

  return NextResponse.json(dtos)
}
