import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { TopBar } from './AdminApp.jsx'
import { inputClass, Spinner, useToast } from './ui.jsx'

export default function Categories() {
  const toast = useToast()
  const [list, setList] = useState(null)
  const [name, setName] = useState('')
  const [editing, setEditing] = useState(null)

  const load = () => api('/api/admin/categories').then((d) => setList(d.categories)).catch((e) => toast(e.message, 'error'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [])

  const add = async (e) => {
    e.preventDefault()
    try {
      await api('/api/admin/categories', { method: 'POST', body: { name } })
      setName('')
      toast('Category added')
      load()
    } catch (err) {
      toast(err.message, 'error')
    }
  }
  const rename = async (e) => {
    e.preventDefault()
    try {
      await api(`/api/admin/categories/${editing.id}`, { method: 'PUT', body: { name: editing.name } })
      setEditing(null)
      load()
    } catch (err) {
      toast(err.message, 'error')
    }
  }
  const remove = async (c) => {
    const msg = c.product_count
      ? `Delete "${c.name}"? Its ${c.product_count} products stay in the shop, just without a category.`
      : `Delete "${c.name}"?`
    if (!window.confirm(msg)) return
    await api(`/api/admin/categories/${c.id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'))
    load()
  }

  return (
    <>
      <TopBar title="Categories" />
      <div className="mx-auto max-w-lg px-4 pt-5">
        <form onSubmit={add} className="flex gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category, e.g. Anklets" className={inputClass} maxLength={40} />
          <button disabled={!name.trim()} className="shrink-0 rounded-xl bg-wine px-5 font-medium text-white disabled:opacity-50">Add</button>
        </form>
        {!list ? (
          <div className="flex justify-center py-16 text-wine"><Spinner className="h-8 w-8" /></div>
        ) : (
          <ul className="mt-5 space-y-2">
            {list.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-sm">
                {editing?.id === c.id ? (
                  <form onSubmit={rename} className="flex flex-1 gap-2">
                    <input autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className={`${inputClass} py-2`} />
                    <button className="text-sm font-medium text-wine">Save</button>
                  </form>
                ) : (
                  <>
                    <div className="flex-1">
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted">{c.product_count} products</p>
                    </div>
                    <button onClick={() => setEditing({ id: c.id, name: c.name })} className="px-3 py-2 text-sm text-wine">Rename</button>
                    <button onClick={() => remove(c)} className="px-3 py-2 text-sm text-red-600">Delete</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
