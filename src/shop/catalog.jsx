import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { api } from '../lib/api.js'
import { DEFAULT_NUMBER } from '../lib/whatsapp.js'

const CatalogContext = createContext(null)

// Loads the whole catalog (it's small) and shares it with every page.
// It refreshes quietly when the shop tab comes back into view, and straight away
// when the admin in the same browser saves a change, so new products show without a reload.
export function CatalogProvider({ children }) {
  const [state, setState] = useState({ loading: true, error: null, categories: [], codes: [], products: [], whatsapp: DEFAULT_NUMBER })
  const load = useCallback((quiet = false) => {
    if (!quiet) setState((s) => ({ ...s, loading: true, error: null }))
    api('/api/catalog')
      .then((d) => setState({ loading: false, error: null, ...d, whatsapp: d.whatsapp || DEFAULT_NUMBER }))
      .catch((e) => {
        if (!quiet) setState((s) => ({ ...s, loading: false, error: e.message }))
      })
  }, [])
  useEffect(() => {
    load()
    let last = Date.now()
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5000) return
      last = Date.now()
      load(true)
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel('sbc-catalog') : null
    if (channel) channel.onmessage = () => { last = Date.now(); load(true) }
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
      channel?.close()
    }
  }, [load])
  return <CatalogContext.Provider value={{ ...state, reload: () => load() }}>{children}</CatalogContext.Provider>
}

export const useCatalog = () => useContext(CatalogContext)
