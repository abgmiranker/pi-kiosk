import { writeFileSync, readFileSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { ContentUpdatePayload } from './types'

const CACHE_DIR = process.env.CACHE_DIR ?? '/etc/pi-agent'
const CACHE_FILE = join(CACHE_DIR, 'last-payload.json')

export function cachePayload(payload: ContentUpdatePayload): void {
  try {
    mkdirSync(CACHE_DIR, { recursive: true })
    writeFileSync(CACHE_FILE, JSON.stringify(payload, null, 2), 'utf8')
  } catch (err) {
    console.warn('[cache] Failed to write cache:', err)
  }
}

export function getCachedPayload(): ContentUpdatePayload | null {
  try {
    const raw = readFileSync(CACHE_FILE, 'utf8')
    return JSON.parse(raw) as ContentUpdatePayload
  } catch {
    return null
  }
}
