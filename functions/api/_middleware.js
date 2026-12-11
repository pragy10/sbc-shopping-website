import { error } from '../_lib/util.js'

// Turns unexpected errors into a short JSON message instead of a blank 500,
// so problems (e.g. "no such table" before migrations are run) are easy to spot.
export async function onRequest(context) {
  try {
    return await context.next()
  } catch (e) {
    console.error(e)
    const msg = String(e?.message || e)
    const hint = /no such table|no such column/i.test(msg)
      ? ' (the live database is missing tables: run "npm run db:migrate:remote")'
      : /Cannot read properties of undefined.*(prepare|batch)/i.test(msg)
        ? ' (the D1 database is not connected to this Pages project)'
        : ''
    return error(500, msg + hint)
  }
}
