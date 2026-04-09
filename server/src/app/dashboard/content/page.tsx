'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import type { ContentItemDto } from '@/types'

export default function ContentPage() {
  const [items, setItems] = useState<ContentItemDto[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [formType, setFormType] = useState<'image' | 'spa'>('image')
  const [formName, setFormName] = useState('')
  const [formUrl, setFormUrl] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null)

  const showToast = (msg: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ msg, kind })
    setTimeout(() => setToast(null), 3500)
  }

  const fetchItems = useCallback(async () => {
    const res = await fetch('/api/content')
    setItems(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => { fetchItems() }, [fetchItems])

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) return showToast('Name is required', 'err')

    const fd = new FormData()
    fd.append('name', formName.trim())
    fd.append('type', formType)

    if (formType === 'image') {
      const file = fileRef.current?.files?.[0]
      if (!file) return showToast('Please choose an image file', 'err')
      fd.append('file', file)
    } else {
      if (formUrl.trim()) {
        fd.append('url', formUrl.trim())
      } else {
        const file = fileRef.current?.files?.[0]
        if (!file) return showToast('Provide a URL or upload a .zip bundle', 'err')
        fd.append('file', file)
      }
    }

    setUploading(true)
    const res = await fetch('/api/content/upload', { method: 'POST', body: fd })
    setUploading(false)

    if (res.ok) {
      showToast('Content added')
      setShowForm(false)
      setFormName('')
      setFormUrl('')
      if (fileRef.current) fileRef.current.value = ''
      fetchItems()
    } else {
      const { error } = await res.json()
      showToast(error ?? 'Upload failed', 'err')
    }
  }

  const deleteItem = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This will remove it from all playlists.`)) return
    await fetch(`/api/content/${id}`, { method: 'DELETE' })
    fetchItems()
  }

  if (loading) return <PageShell title="Content Library"><LoadingRows /></PageShell>

  return (
    <PageShell title="Content Library" subtitle={`${items.length} item${items.length !== 1 ? 's' : ''}`}>
      {toast && (
        <div className={`mb-4 px-4 py-2 text-white text-sm rounded-lg w-fit ${toast.kind === 'ok' ? 'bg-brand-600' : 'bg-red-600'}`}>
          {toast.msg}
        </div>
      )}

      <div className="mb-5">
        {!showForm ? (
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Content
          </button>
        ) : (
          <form
            onSubmit={handleUpload}
            className="bg-gray-900 border border-gray-800 rounded-xl p-5 max-w-lg space-y-4"
          >
            <h2 className="font-medium text-white">Add Content</h2>

            <div className="flex gap-2">
              {(['image', 'spa'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFormType(t)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${formType === t ? 'bg-brand-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}
                >
                  {t === 'image' ? 'Image' : 'Web App (SPA)'}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Display Name</label>
              <input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g. Lobby Slideshow"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-brand-500"
              />
            </div>

            {formType === 'image' ? (
              <div>
                <label className="block text-xs text-gray-500 mb-1">Image File</label>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.gif,.webp,.svg"
                  className="text-sm text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-gray-700 file:text-gray-300 file:text-sm hover:file:bg-gray-600"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">External URL <span className="text-gray-600">(optional — use instead of file)</span></label>
                  <input
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://example.com/app"
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-brand-500"
                  />
                </div>
                {!formUrl && (
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">SPA Bundle (.zip)</label>
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".zip"
                      className="text-sm text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-gray-700 file:text-gray-300 file:text-sm hover:file:bg-gray-600"
                    />
                  </div>
                )}
              </>
            )}

            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={uploading}
                className="px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
              >
                {uploading ? 'Uploading…' : 'Add'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-gray-400 font-medium">No content yet</p>
          <p className="text-gray-600 text-sm mt-2">Upload images or add web app URLs to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item) => (
            <ContentCard key={item.id} item={item} onDelete={() => deleteItem(item.id, item.name)} />
          ))}
        </div>
      )}
    </PageShell>
  )
}

function ContentCard({ item, onDelete }: { item: ContentItemDto; onDelete: () => void }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden group">
      <div className="h-36 bg-gray-800 flex items-center justify-center relative">
        {item.type === 'image' ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-2 text-gray-600">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
            <span className="text-xs">Web App</span>
          </div>
        )}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
          <button
            onClick={onDelete}
            className="p-2 bg-red-600/80 hover:bg-red-600 rounded-full text-white transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
      <div className="px-3 py-2.5">
        <p className="text-sm font-medium text-white truncate">{item.name}</p>
        <p className="text-xs text-gray-500 mt-0.5 capitalize">{item.type === 'spa' ? 'Web App' : 'Image'}</p>
      </div>
    </div>
  )
}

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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-48 bg-gray-800 rounded-xl animate-pulse" />
      ))}
    </div>
  )
}
