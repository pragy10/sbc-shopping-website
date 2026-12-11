export async function api(path, { method = 'GET', body, headers } = {}) {
  const isForm = body instanceof FormData
  const res = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body && !isForm ? { 'content-type': 'application/json', ...headers } : headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  })
  let data = null
  try {
    data = await res.json()
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const err = new Error(data?.error || `Something went wrong (${res.status})`)
    err.status = res.status
    throw err
  }
  // Tell any open shop tab in this browser that products changed.
  if (method !== 'GET' && path.startsWith('/api/admin/') && 'BroadcastChannel' in window) {
    const ch = new BroadcastChannel('sbc-catalog')
    ch.postMessage('changed')
    ch.close()
  }
  return data
}
