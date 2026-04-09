import path from 'path'

/** Absolute path to the root content directory */
export function getContentDir(): string {
  return path.join(process.cwd(), 'content')
}

/** Absolute path to the images sub-directory */
export function getImagesDir(): string {
  return path.join(getContentDir(), 'images')
}

/** Absolute path to a specific SPA bundle directory */
export function getSpaDir(id: string): string {
  return path.join(getContentDir(), 'spa', id)
}

/** Public URL for an uploaded image file */
export function imageUrl(filename: string, serverUrl?: string): string {
  const base = serverUrl ?? process.env.NEXT_PUBLIC_SERVER_URL ?? ''
  return `${base}/api/files/images/${filename}`
}

/** Public URL for an SPA bundle's index.html */
export function spaUrl(id: string, serverUrl?: string): string {
  const base = serverUrl ?? process.env.NEXT_PUBLIC_SERVER_URL ?? ''
  return `${base}/api/files/spa/${id}/index.html`
}

/** Derive a public URL from the stored path field */
export function resolveContentUrl(type: string, storedPath: string, serverUrl?: string): string {
  if (type === 'spa' && storedPath.startsWith('http')) {
    return storedPath
  }
  const base = serverUrl ?? process.env.NEXT_PUBLIC_SERVER_URL ?? ''
  return `${base}/api/files/${storedPath}`
}
