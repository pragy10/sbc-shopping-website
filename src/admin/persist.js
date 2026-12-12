// Keeps unfinished admin work safe across reloads, crashes and lost connections.
// Photos (as files) go in IndexedDB; small form fields go in localStorage.
// Both work on phones, offline, and over plain http on the local network.

const DB_NAME = 'sbc-admin'
const STORE = 'kv'
let dbPromise = null

function openDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('No IndexedDB'))
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

function tx(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode)
        const out = fn(t.objectStore(STORE))
        t.oncomplete = () => resolve(out?.result)
        t.onerror = () => reject(t.error)
        t.onabort = () => reject(t.error)
      }),
  )
}

// Never let storage problems break the admin: failures just mean no persistence.
export const idbGet = (key) => tx('readonly', (s) => s.get(key)).catch(() => undefined)
export const idbSet = (key, value) => tx('readwrite', (s) => s.put(value, key)).catch(() => {})
export const idbDel = (key) => tx('readwrite', (s) => s.delete(key)).catch(() => {})
export const idbKeys = (prefix) =>
  tx('readonly', (s) => s.getAllKeys())
    .then((keys) => (keys || []).filter((k) => String(k).startsWith(prefix)))
    .catch(() => [])

export const lsGet = (key, fallback = null) => {
  try {
    const v = localStorage.getItem(key)
    return v ? JSON.parse(v) : fallback
  } catch {
    return fallback
  }
}
export const lsSet = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or blocked */
  }
}
export const lsDel = (key) => {
  try {
    localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

// crypto.randomUUID only exists on https/localhost; phones testing over http://192.168… need a fallback.
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

// Retries network hiccups and server errors with growing waits. Doesn't retry
// mistakes that won't fix themselves (bad input, logged out).
export async function withRetry(fn, { tries = 4, onRetry } = {}) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      return await fn()
    } catch (e) {
      last = e
      const permanent = e.status && e.status < 500 && e.status !== 408 && e.status !== 429
      if (permanent || i === tries - 1) break
      onRetry?.(i + 1, e)
      await new Promise((r) => setTimeout(r, Math.min(15000, 1000 * 2 ** i) + Math.random() * 400))
      if (!navigator.onLine) await waitOnline()
    }
  }
  throw last
}

export const waitOnline = () =>
  navigator.onLine ? Promise.resolve() : new Promise((r) => window.addEventListener('online', r, { once: true }))

// Asks the browser not to clear our saved files when the phone is low on space.
export const askPersistentStorage = () => navigator.storage?.persist?.().catch(() => {})
