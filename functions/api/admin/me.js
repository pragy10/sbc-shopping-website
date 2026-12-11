import { json } from '../../_lib/util.js'

// Reaching this means the middleware accepted the session cookie.
export const onRequestGet = () => json({ ok: true })
