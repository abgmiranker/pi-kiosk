import { NextResponse } from 'next/server'
import { getContentDir } from '@/lib/content'
import { promises as fs } from 'fs'
import nodePath from 'path'

export const dynamic = 'force-dynamic'

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: pathParts } = await params
  const relativePath = pathParts.join('/')
  const contentDir = getContentDir()
  const absolutePath = nodePath.join(contentDir, relativePath)

  // Security: ensure the resolved path is inside contentDir
  if (!absolutePath.startsWith(contentDir + nodePath.sep) && absolutePath !== contentDir) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const buffer = await fs.readFile(absolutePath)
    const ext = nodePath.extname(absolutePath).toLowerCase()
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream'

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
}
