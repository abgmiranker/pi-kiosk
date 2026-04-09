import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { resolveContentUrl } from '@/lib/content'
import type { ContentItemDto } from '@/types'

export const dynamic = 'force-dynamic'

export async function GET() {
  const items = await prisma.contentItem.findMany({ orderBy: { createdAt: 'desc' } })
  const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? ''

  const dtos: ContentItemDto[] = items.map((item) => ({
    id: item.id,
    name: item.name,
    type: item.type as 'image' | 'spa',
    path: item.path,
    url: resolveContentUrl(item.type, item.path, serverUrl),
    createdAt: item.createdAt.toISOString(),
  }))

  return NextResponse.json(dtos)
}
