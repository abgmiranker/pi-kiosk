'use client'

import { useEffect, useState, useCallback } from 'react'
import type { DeviceDto, PlaylistDto } from '@/types'

export default function DevicesPage() {
  const [devices, setDevices] = useState<DeviceDto[]>([])
  const [playlists, setPlaylists] = useState<PlaylistDto[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [assigningId, setAssigningId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const fetchAll = useCallback(async () => {
    const [devRes, playRes] = await Promise.all([
      fetch('/api/devices'),
      fetch('/api/playlists'),
    ])
    setDevices(await devRes.json())
    setPlaylists(await playRes.json())
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchAll()
    const interval = setInterval(fetchAll, 15_000)
    return () => clearInterval(interval)
  }, [fetchAll])

  const saveRename = async (id: string) => {
    await fetch(`/api/devices/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName }),
    })
    setEditingId(null)
    fetchAll()
  }

  const deleteDevice = async (id: string) => {
    if (!confirm('Remove this device from the control plane?')) return
    await fetch(`/api/devices/${id}`, { method: 'DELETE' })
    fetchAll()
  }

  const assignPlaylist = async (deviceId: string, playlistId: string | null) => {
    await fetch(`/api/devices/${deviceId}/assign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlistId }),
    })
    setAssigningId(null)
    showToast(playlistId ? 'Playlist assigned and pushed to device' : 'Playlist removed')
    fetchAll()
  }

  const rebootDevice = async (id: string, name: string) => {
    if (!confirm(`Reboot "${name}"?`)) return
    await fetch(`/api/devices/${id}/reboot`, { method: 'POST' })
    showToast(`Reboot command sent to ${name}`)
  }

  if (loading) return <PageShell title="Devices"><LoadingRows /></PageShell>

  return (
    <PageShell title="Devices" subtitle={`${devices.length} device${devices.length !== 1 ? 's' : ''} registered`}>
      {toast && (
        <div className="mb-4 px-4 py-2 bg-brand-600 text-white text-sm rounded-lg w-fit">
          {toast}
        </div>
      )}

      {devices.length === 0 ? (
        <EmptyState
          icon="monitor"
          title="No devices yet"
          description="Devices appear here automatically when the Pi agent connects for the first time."
        />
      ) : (
        <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3 font-medium">Device</th>
                <th className="text-left px-5 py-3 font-medium">Network</th>
                <th className="text-left px-5 py-3 font-medium">Last Seen</th>
                <th className="text-left px-5 py-3 font-medium">Playlist</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {devices.map((device) => (
                <tr key={device.id} className="hover:bg-gray-800/40 transition-colors">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${device.status === 'online' ? 'bg-green-400' : 'bg-gray-600'}`} />
                      <div>
                        {editingId === device.id ? (
                          <form
                            onSubmit={(e) => { e.preventDefault(); saveRename(device.id) }}
                            className="flex gap-2"
                          >
                            <input
                              autoFocus
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="bg-gray-800 border border-gray-600 rounded px-2 py-0.5 text-sm text-white w-32"
                            />
                            <button type="submit" className="text-brand-500 hover:text-brand-400 text-xs">Save</button>
                            <button type="button" onClick={() => setEditingId(null)} className="text-gray-500 hover:text-gray-300 text-xs">Cancel</button>
                          </form>
                        ) : (
                          <button
                            onClick={() => { setEditingId(device.id); setEditName(device.name) }}
                            className="font-medium text-white hover:text-brand-400 text-left"
                          >
                            {device.name}
                          </button>
                        )}
                        <p className="text-xs text-gray-500 mt-0.5">{device.hostname}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-gray-300">{device.ipAddress ?? '—'}</p>
                    <p className="text-xs text-gray-600 font-mono">{device.macAddress ?? ''}</p>
                  </td>
                  <td className="px-5 py-4 text-gray-400">
                    {device.lastSeen ? <RelativeTime iso={device.lastSeen} /> : '—'}
                  </td>
                  <td className="px-5 py-4">
                    {assigningId === device.id ? (
                      <div className="flex items-center gap-2">
                        <select
                          autoFocus
                          defaultValue={device.assignedPlaylistId ?? ''}
                          onChange={(e) => assignPlaylist(device.id, e.target.value || null)}
                          className="bg-gray-800 border border-gray-600 rounded px-2 py-1 text-sm text-white"
                        >
                          <option value="">— None —</option>
                          {playlists.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                        <button onClick={() => setAssigningId(null)} className="text-gray-500 hover:text-gray-300 text-xs">Cancel</button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setAssigningId(device.id)}
                        className={`text-sm ${device.assignedPlaylistName ? 'text-brand-400 hover:text-brand-300' : 'text-gray-600 hover:text-gray-400'}`}
                      >
                        {device.assignedPlaylistName ?? 'Assign playlist…'}
                      </button>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => rebootDevice(device.id, device.name)}
                        title="Reboot device"
                        className="p-1.5 rounded-lg text-gray-500 hover:text-yellow-400 hover:bg-gray-800 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                      </button>
                      <button
                        onClick={() => deleteDevice(device.id)}
                        title="Remove device"
                        className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-gray-800 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageShell>
  )
}

// ─── Shared helpers ────────────────────────────────────────────────────────────

function PageShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        {subtitle && <p className="text-gray-500 text-sm mt-1">{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

function LoadingRows() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-14 bg-gray-800 rounded-xl animate-pulse" />
      ))}
    </div>
  )
}

function EmptyState({ icon, title, description }: { icon: string; title: string; description: string }) {
  void icon
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <p className="text-gray-400 font-medium">{title}</p>
      <p className="text-gray-600 text-sm mt-2 max-w-xs">{description}</p>
    </div>
  )
}

function RelativeTime({ iso }: { iso: string }) {
  const diff = Date.now() - new Date(iso).getTime()
  const secs = Math.floor(diff / 1000)
  if (secs < 60) return <span>{secs}s ago</span>
  const mins = Math.floor(secs / 60)
  if (mins < 60) return <span>{mins}m ago</span>
  const hrs = Math.floor(mins / 60)
  return <span>{hrs}h ago</span>
}
