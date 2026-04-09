'use client'

import { useEffect, useState, useCallback } from 'react'
import type { ContentItemDto, PlaylistDto, PlaylistItemDto } from '@/types'

export default function PlaylistsPage() {
  const [playlists, setPlaylists] = useState<PlaylistDto[]>([])
  const [contentItems, setContentItems] = useState<ContentItemDto[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [creatingNew, setCreatingNew] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const fetchAll = useCallback(async () => {
    const [plRes, ctRes] = await Promise.all([
      fetch('/api/playlists'),
      fetch('/api/content'),
    ])
    const pl: PlaylistDto[] = await plRes.json()
    setPlaylists(pl)
    setContentItems(await ctRes.json())
    setLoading(false)
    if (pl.length > 0 && !selectedId) setSelectedId(pl[0].id)
  }, [selectedId])

  useEffect(() => { fetchAll() }, [fetchAll])

  const createPlaylist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    const res = await fetch('/api/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    })
    const pl: PlaylistDto = await res.json()
    setNewName('')
    setCreatingNew(false)
    await fetchAll()
    setSelectedId(pl.id)
  }

  const deletePlaylist = async (id: string) => {
    if (!confirm('Delete this playlist?')) return
    await fetch(`/api/playlists/${id}`, { method: 'DELETE' })
    setSelectedId(null)
    fetchAll()
  }

  const addItem = async (playlistId: string, contentItemId: string) => {
    await fetch(`/api/playlists/${playlistId}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentItemId, durationSeconds: 10 }),
    })
    fetchAll()
  }

  const removeItem = async (playlistId: string, itemId: string) => {
    await fetch(`/api/playlists/${playlistId}/items`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId }),
    })
    fetchAll()
  }

  const updateDuration = async (playlistId: string, item: PlaylistItemDto, secs: number) => {
    await fetch(`/api/playlists/${playlistId}/items`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ id: item.id, durationSeconds: secs, order: item.order }]),
    })
    fetchAll()
  }

  const moveItem = async (playlistId: string, items: PlaylistItemDto[], fromIdx: number, toIdx: number) => {
    const reordered = [...items]
    const [moved] = reordered.splice(fromIdx, 1)
    reordered.splice(toIdx, 0, moved)
    const updates = reordered.map((it, i) => ({ id: it.id, durationSeconds: it.durationSeconds, order: i }))
    await fetch(`/api/playlists/${playlistId}/items`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
    fetchAll()
  }

  const renamePlaylist = async (id: string, name: string) => {
    await fetch(`/api/playlists/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    showToast('Renamed')
    fetchAll()
  }

  const selectedPlaylist = playlists.find((p) => p.id === selectedId) ?? null

  if (loading) {
    return (
      <div className="p-8">
        <div className="h-8 w-48 bg-gray-800 rounded animate-pulse mb-8" />
        <div className="flex gap-6">
          <div className="w-56 h-64 bg-gray-800 rounded-xl animate-pulse" />
          <div className="flex-1 h-64 bg-gray-800 rounded-xl animate-pulse" />
        </div>
      </div>
    )
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-white">Playlists</h1>
        <p className="text-gray-500 text-sm mt-1">{playlists.length} playlist{playlists.length !== 1 ? 's' : ''}</p>
      </div>

      {toast && (
        <div className="mb-4 px-4 py-2 bg-brand-600 text-white text-sm rounded-lg w-fit">{toast}</div>
      )}

      <div className="flex gap-6 items-start">
        {/* Playlist list (left sidebar) */}
        <div className="w-56 flex-shrink-0">
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            {playlists.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left px-4 py-3 text-sm border-b border-gray-800 last:border-0 transition-colors ${selectedId === p.id ? 'bg-brand-600/20 text-brand-400' : 'text-gray-300 hover:bg-gray-800'}`}
              >
                {p.name}
                <span className="block text-xs text-gray-500 mt-0.5">{p.items.length} item{p.items.length !== 1 ? 's' : ''}</span>
              </button>
            ))}

            {creatingNew ? (
              <form onSubmit={createPlaylist} className="p-3 border-t border-gray-800">
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Playlist name"
                  className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 mb-2"
                />
                <div className="flex gap-2">
                  <button type="submit" className="text-xs text-brand-500 hover:text-brand-400">Create</button>
                  <button type="button" onClick={() => setCreatingNew(false)} className="text-xs text-gray-500 hover:text-gray-300">Cancel</button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setCreatingNew(true)}
                className="w-full text-left px-4 py-3 text-sm text-gray-600 hover:text-gray-300 hover:bg-gray-800 transition-colors flex items-center gap-2 border-t border-gray-800"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                New playlist
              </button>
            )}
          </div>
        </div>

        {/* Playlist editor (right) */}
        {selectedPlaylist ? (
          <PlaylistEditor
            playlist={selectedPlaylist}
            contentItems={contentItems}
            onAddItem={(cid) => addItem(selectedPlaylist.id, cid)}
            onRemoveItem={(itemId) => removeItem(selectedPlaylist.id, itemId)}
            onUpdateDuration={(item, secs) => updateDuration(selectedPlaylist.id, item, secs)}
            onMove={(from, to) => moveItem(selectedPlaylist.id, selectedPlaylist.items, from, to)}
            onRename={(name) => renamePlaylist(selectedPlaylist.id, name)}
            onDelete={() => deletePlaylist(selectedPlaylist.id)}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center py-24 text-center">
            <div>
              <p className="text-gray-400">Select a playlist to edit</p>
              <p className="text-gray-600 text-sm mt-1">or create a new one</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Playlist Editor ───────────────────────────────────────────────────────────

interface EditorProps {
  playlist: PlaylistDto
  contentItems: ContentItemDto[]
  onAddItem: (contentItemId: string) => void
  onRemoveItem: (itemId: string) => void
  onUpdateDuration: (item: PlaylistItemDto, secs: number) => void
  onMove: (from: number, to: number) => void
  onRename: (name: string) => void
  onDelete: () => void
}

function PlaylistEditor({
  playlist,
  contentItems,
  onAddItem,
  onRemoveItem,
  onUpdateDuration,
  onMove,
  onRename,
  onDelete,
}: EditorProps) {
  const [editingName, setEditingName] = useState(false)
  const [nameVal, setNameVal] = useState(playlist.name)
  const [addingItem, setAddingItem] = useState(false)

  // Sync name input when playlist changes
  useEffect(() => { setNameVal(playlist.name) }, [playlist.name])

  const alreadyAdded = new Set(playlist.items.map((i) => i.contentItemId))
  const available = contentItems.filter((c) => !alreadyAdded.has(c.id))

  return (
    <div className="flex-1 min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        {editingName ? (
          <form
            onSubmit={(e) => { e.preventDefault(); onRename(nameVal); setEditingName(false) }}
            className="flex gap-2 items-center"
          >
            <input
              autoFocus
              value={nameVal}
              onChange={(e) => setNameVal(e.target.value)}
              className="bg-gray-800 border border-gray-600 rounded-lg px-3 py-1.5 text-lg font-semibold text-white focus:outline-none focus:border-brand-500"
            />
            <button type="submit" className="text-brand-500 hover:text-brand-400 text-sm">Save</button>
            <button type="button" onClick={() => setEditingName(false)} className="text-gray-500 hover:text-gray-300 text-sm">Cancel</button>
          </form>
        ) : (
          <button
            onClick={() => setEditingName(true)}
            className="text-xl font-semibold text-white hover:text-brand-400 transition-colors"
          >
            {playlist.name}
          </button>
        )}

        <button
          onClick={onDelete}
          className="text-xs text-gray-600 hover:text-red-400 transition-colors"
        >
          Delete playlist
        </button>
      </div>

      {/* Items */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden mb-4">
        {playlist.items.length === 0 ? (
          <div className="py-12 text-center text-gray-600 text-sm">
            No items — add content below
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3 font-medium w-8">#</th>
                <th className="text-left px-4 py-3 font-medium">Content</th>
                <th className="text-left px-4 py-3 font-medium">Type</th>
                <th className="text-left px-4 py-3 font-medium w-32">Duration (s)</th>
                <th className="px-4 py-3 w-20" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {playlist.items.map((item, idx) => (
                <tr key={item.id} className="hover:bg-gray-800/40">
                  <td className="px-4 py-3 text-gray-600">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {item.contentItem.type === 'image' ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.contentItem.url}
                          alt=""
                          className="w-10 h-7 object-cover rounded flex-shrink-0 bg-gray-700"
                        />
                      ) : (
                        <div className="w-10 h-7 bg-gray-700 rounded flex items-center justify-center flex-shrink-0">
                          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                          </svg>
                        </div>
                      )}
                      <span className="text-white">{item.contentItem.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-400 capitalize">
                    {item.contentItem.type === 'spa' ? 'Web App' : 'Image'}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min="0"
                      max="3600"
                      defaultValue={item.durationSeconds}
                      onBlur={(e) => onUpdateDuration(item, parseInt(e.target.value) || 10)}
                      className="w-20 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-sm text-white text-center focus:outline-none focus:border-brand-500"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        onClick={() => idx > 0 && onMove(idx, idx - 1)}
                        disabled={idx === 0}
                        className="p-1 text-gray-600 hover:text-gray-300 disabled:opacity-20"
                        title="Move up"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                        </svg>
                      </button>
                      <button
                        onClick={() => idx < playlist.items.length - 1 && onMove(idx, idx + 1)}
                        disabled={idx === playlist.items.length - 1}
                        className="p-1 text-gray-600 hover:text-gray-300 disabled:opacity-20"
                        title="Move down"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                      <button
                        onClick={() => onRemoveItem(item.id)}
                        className="p-1 text-gray-600 hover:text-red-400 ml-1"
                        title="Remove"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add content */}
      {available.length > 0 && (
        <div>
          {!addingItem ? (
            <button
              onClick={() => setAddingItem(true)}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add content item
            </button>
          ) : (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-xs text-gray-500 mb-3 uppercase tracking-wider">Choose content to add</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {available.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => { onAddItem(c.id); setAddingItem(false) }}
                    className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm text-gray-300 hover:text-white transition-colors text-left"
                  >
                    <span className="text-xs text-gray-600 uppercase">{c.type === 'spa' ? 'app' : c.type}</span>
                    <span className="truncate">{c.name}</span>
                  </button>
                ))}
              </div>
              <button onClick={() => setAddingItem(false)} className="mt-3 text-xs text-gray-600 hover:text-gray-400">Cancel</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
