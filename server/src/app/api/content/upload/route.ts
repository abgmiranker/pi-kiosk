import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getImagesDir, getSpaDir, resolveContentUrl } from '@/lib/content'
import { promises as fs } from 'fs'
import path from 'path'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const formData = await req.formData()
  const name = formData.get('name') as string | null
  const type = formData.get('type') as string | null
  const file = formData.get('file') as File | null
  const externalUrl = formData.get('url') as string | null

  if (!name || !type) {
    return NextResponse.json({ error: 'name and type are required' }, { status: 400 })
  }

  if (type === 'image') {
    if (!file) return NextResponse.json({ error: 'file is required for image' }, { status: 400 })

    const ext = path.extname(file.name).toLowerCase() || '.bin'
    const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg']
    if (!allowedExts.includes(ext)) {
      return NextResponse.json({ error: 'Unsupported image format' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const imagesDir = getImagesDir()
    await fs.mkdir(imagesDir, { recursive: true })

    const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}${ext}`
    await fs.writeFile(path.join(imagesDir, filename), buffer)

    const storedPath = `images/${filename}`
    const item = await prisma.contentItem.create({
      data: { name, type: 'image', path: storedPath },
    })

    const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? ''
    return NextResponse.json({ ...item, url: resolveContentUrl('image', storedPath, serverUrl) })
  }

  if (type === 'spa') {
    if (externalUrl) {
      const item = await prisma.contentItem.create({
        data: { name, type: 'spa', path: externalUrl },
      })
      return NextResponse.json({ ...item, url: externalUrl })
    }

    if (!file) return NextResponse.json({ error: 'file or url required for spa' }, { status: 400 })

    if (!file.name.endsWith('.zip')) {
      return NextResponse.json({ error: 'SPA must be a .zip file' }, { status: 400 })
    }

    const item = await prisma.contentItem.create({
      data: { name, type: 'spa', path: '' },
    })

    const spaDir = getSpaDir(item.id)
    await fs.mkdir(spaDir, { recursive: true })

    const buffer = Buffer.from(await file.arrayBuffer())

    // Extract zip using adm-zip (pure JS, no optional cloud deps)
    const AdmZip = (await import('adm-zip')).default
    const zip = new AdmZip(buffer)
    zip.extractAllTo(spaDir, true)

    const storedPath = `spa/${item.id}/index.html`
    const updated = await prisma.contentItem.update({
      where: { id: item.id },
      data: { path: storedPath },
    })

    const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL ?? ''
    return NextResponse.json({ ...updated, url: resolveContentUrl('spa', storedPath, serverUrl) })
  }

  return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
}
