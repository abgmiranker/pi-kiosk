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
