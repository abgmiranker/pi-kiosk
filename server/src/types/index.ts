export interface DeviceDto {
  id: string
  name: string
  hostname: string
  ipAddress: string | null
  macAddress: string | null
  lastSeen: string | null
  status: 'online' | 'offline'
  assignedPlaylistId: string | null
  assignedPlaylistName: string | null
  createdAt: string
}

export interface ContentItemDto {
  id: string
  name: string
  type: 'image' | 'spa'
  path: string
  url: string
  createdAt: string
}

export interface PlaylistItemDto {
  id: string
  contentItemId: string
  contentItem: ContentItemDto
  durationSeconds: number
  order: number
}

export interface PlaylistDto {
  id: string
  name: string
  items: PlaylistItemDto[]
  createdAt: string
}

export interface ContentUpdatePayload {
  playlistId: string
  playlistName: string
  items: Array<{
    id: string
    type: 'image' | 'spa'
    url: string
    durationSeconds: number
  }>
}

/** Published by Pi agent to kiosk/devices/:id/status/register */
export interface RegisterPayload {
  hostname: string
  ip: string
  mac: string
  os?: string
}
