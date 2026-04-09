import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getContentDir } from '@/lib/content'
import { promises as fs } from 'fs'
import path from 'path'

export const dynamic = 'force-dynamic'

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const item = await prisma.contentItem.findUnique({ where: { id } })
  if (!item) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Delete files from disk (best-effort)
  try {
    if (item.type === 'image') {
      await fs.unlink(path.join(getContentDir(), item.path))
    } else if (item.type === 'spa' && !item.path.startsWith('http')) {
      const spaDir = path.join(getContentDir(), 'spa', item.id)
      await fs.rm(spaDir, { recursive: true, force: true })
    }
  } catch {
    // File may already be gone; proceed with DB deletion
  }

  await prisma.contentItem.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
