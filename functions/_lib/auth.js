// Admin authentication: one password and a signed, long-lived cookie,
// so the seller logs in once on her phone and stays logged in.
// The first password is the ADMIN_PASSWORD secret. Once she changes it in the admin,
// a salted PBKDF2 hash is kept in the settings table and the secret is no longer used.
// Changing the password also logs out every other phone, because the cookie
// signature includes the stored password's salt.

const COOKIE = 'sbc_admin'
const MAX_AGE = 60 * 60 * 24 * 90 // 90 days
const enc = new TextEncoder()

const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64url = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) =>
    c.charCodeAt(0),
  )

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
}

function requireSecrets(env) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET must be set (32+ chars)')
  if (!env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD must be set')
}

const PW_KEY = 'admin_password'
const ITERATIONS = 100000 // the most Cloudflare Workers allow

async function storedPassword(env) {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(PW_KEY).first()
  if (!row) return null
  const [, iter, salt, hash] = row.value.split('$')
  return { iter: Number(iter), salt, hash }
}

async function pbkdf2(password, saltB64, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64url(saltB64), iterations: iter }, key, 256)
  return b64url(bits)
}

export async function setPassword(env, password) {
  const salt = b64url(crypto.getRandomValues(new Uint8Array(16)))
  const hash = await pbkdf2(password, salt, ITERATIONS)
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(PW_KEY, `pbkdf2$${ITERATIONS}$${salt}$${hash}`)
    .run()
}

// Changes whenever the password changes, so old cookies stop working.
const sessionSecret = async (env) => env.SESSION_SECRET + ((await storedPassword(env))?.salt || '')

export async function createSessionCookie(env, secure) {
  requireSecrets(env)
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE
  const payload = `v1.${exp}`
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(await sessionSecret(env)), enc.encode(payload))
  const value = `${payload}.${b64url(sig)}`
  return `${COOKIE}=${value}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`
}

export const clearSessionCookie = (secure) =>
  `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`

export async function isAuthed(request, env) {
  requireSecrets(env)
  const cookie = request.headers.get('cookie') || ''
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))
  if (!m) return false
  const parts = m[1].split('.')
  if (parts.length !== 3 || parts[0] !== 'v1') return false
  const exp = Number(parts[1])
  if (!Number.isFinite(exp) || exp < Date.now() / 1000) return false
  try {
    return await crypto.subtle.verify(
      'HMAC',
      await hmacKey(await sessionSecret(env)),
      fromB64url(parts[2]),
      enc.encode(`v1.${exp}`),
    )
  } catch {
    return false
  }
}

// Constant-time password check against the stored hash, or the ADMIN_PASSWORD secret
// if the password was never changed in the admin.
export async function passwordMatches(env, given) {
  requireSecrets(env)
  const stored = await storedPassword(env)
  const [a, b] = stored
    ? [fromB64url(await pbkdf2(given, stored.salt, stored.iter)).buffer, fromB64url(stored.hash).buffer]
    : await Promise.all([
        crypto.subtle.digest('SHA-256', enc.encode(String(given))),
        crypto.subtle.digest('SHA-256', enc.encode(env.ADMIN_PASSWORD)),
      ])
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b)
  const x = new Uint8Array(a), y = new Uint8Array(b)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}
