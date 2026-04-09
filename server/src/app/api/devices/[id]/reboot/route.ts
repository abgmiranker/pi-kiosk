import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { publishReboot } from '@/lib/mqtt-server'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const device = await prisma.device.findUnique({ where: { id } })
  if (!device) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  publishReboot(device.id)
  return NextResponse.json({ ok: true })
}
