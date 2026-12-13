import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { rupees } from '../lib/format.js'
import { applyRule } from '../../functions/_lib/pricing.js'
import { TopBar } from './AdminApp.jsx'
import { Field, inputClass, Spinner, useToast } from './ui.jsx'

const blank = {
  code: '', name: '', shipping_charge: '', admin_note: '', public: 1,
  price_multiplier: '', price_drop_first: '', price_drop_last: '', price_digits: '', price_prefix: '', price_number_label: '', price_rule_text: '',
}

// Live example of a code's price rule, e.g. "LC 1016020 → 1600".
function RulePreview({ f }) {
  const [sample, setSample] = useState('')
  const multiplier = Number(f.price_multiplier)
  if (!(multiplier > 0)) return <p className="text-xs text-muted">Leave "Multiply by" empty for codes without a price on the photo.</p>
  const rule = {
    code: f.code.toUpperCase(),
    multiplier,
    drop_first: Number(f.price_drop_first || 0),
    drop_last: Number(f.price_drop_last || 0),
    prefix: f.price_prefix || null,
  }
  const digits = sample.replace(/\D/g, '')
  const out = digits ? applyRule(rule, digits) : null
  return (
    <div className="rounded-xl bg-blush-50 p-3 text-sm">
      <label className="flex items-center gap-2">
        <span className="shrink-0 text-xs text-muted">Try: {f.price_number_label ? f.price_number_label.toUpperCase() : f.code.toUpperCase() || 'XX'}</span>
        <input value={sample} onChange={(e) => setSample(e.target.value)} inputMode="numeric" placeholder="digits on photo" className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-sm" />
      </label>
      {out && (
        <div className="mt-2 text-xs text-ink/80">
          {out.steps.map((st, i) => <p key={i}>{st}</p>)}
          {out.warnings?.map((w, i) => <p key={`w${i}`} className="text-amber-800">⚠ {w}</p>)}
        </div>
      )}
    </div>
  )
}

// "Describe the rule in your own words": the AI fills in the boxes below; she checks the examples, then saves.
function RuleFromWords({ f, setF }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState(null)
  const fill = async () => {
    setBusy(true)
    setOut(null)
    try {
      const r = await api('/api/admin/codes/parse-rule', { method: 'POST', body: { code: f.code, description: f.price_rule_text } })
      if (!r.ok) return toast(r.error, 'error')
      const s = (v) => (v == null ? '' : String(v))
      setF((x) => ({
        ...x,
        price_multiplier: s(r.rule.multiplier),
        price_drop_first: r.rule.drop_first ? s(r.rule.drop_first) : '',
        price_drop_last: r.rule.drop_last ? s(r.rule.drop_last) : '',
        price_digits: s(r.rule.digits),
        price_prefix: s(r.rule.prefix),
        price_number_label: s(r.rule.number_label),
      }))
      setOut(r)
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-2">
      <Field label="How is the price worked out?" hint="In your own words">
        <textarea
          value={f.price_rule_text}
          onChange={(e) => setF((x) => ({ ...x, price_rule_text: e.target.value }))}
          rows={2}
          maxLength={500}
          placeholder={'e.g. "code number × 4" or "after the number 10, the rest is the price"'}
          className={inputClass}
        />
      </Field>
      <button
        type="button"
        onClick={fill}
        disabled={busy || f.price_rule_text.trim().length < 3}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-gold bg-gold-100/50 py-3 text-sm font-medium text-wine disabled:opacity-50"
      >
        {busy ? <Spinner className="h-4 w-4" /> : '✨'} Fill in the boxes from my words
      </button>
      {out && (
        <div className="rounded-xl bg-white p-3 text-xs text-ink/80">
          {out.rule.explanation && <p className="font-medium text-ink">{out.rule.explanation}</p>}
          {out.examples.map((ex, i) => (
            <p key={i} className="mt-1">
              <span className="font-mono">{ex.input}</span> → <span className="font-semibold text-wine">{rupees(ex.price)}</span>
              <span className="text-muted"> ({ex.steps.join(', ')})</span>
            </p>
          ))}
          {out.notes.map((n, i) => <p key={`n${i}`} className="mt-1 text-amber-800">⚠ {n}</p>)}
          <p className="mt-1.5 text-muted">Check the examples, change any box below if needed, then save.</p>
        </div>
      )}
    </div>
  )
}

function CodeForm({ initial, onClose, onSaved }) {
  const toast = useToast()
  const [f, setF] = useState(() => {
    const v = { ...blank, ...initial, shipping_charge: initial?.shipping_charge ?? '' }
    for (const k of ['price_multiplier', 'price_drop_first', 'price_drop_last', 'price_digits', 'price_prefix', 'price_number_label', 'price_rule_text']) v[k] = v[k] ?? ''
    return v
  })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const isEdit = Boolean(initial?.id)

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const body = { ...f, public: Boolean(Number(f.public)) }
      if (isEdit) await api(`/api/admin/codes/${initial.id}`, { method: 'PUT', body })
      else await api('/api/admin/codes', { method: 'POST', body })
      toast(isEdit ? 'Code saved' : `Code ${f.code.toUpperCase()} added`)
      onSaved()
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-wine-900/30" onClick={onClose}>
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="animate-fade max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-paper p-5 pb-safe"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{isEdit ? `Edit code ${initial.code}` : 'New code'}</h2>
          <button type="button" onClick={onClose} className="p-2 text-muted" aria-label="Close">✕</button>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-[7rem_1fr] gap-3">
            <Field label="Code" required>
              <input value={f.code} onChange={set('code')} required maxLength={12} placeholder="LC" className={`${inputClass} uppercase`} autoFocus={!isEdit} />
            </Field>
            <Field label="Name" hint="Optional">
              <input value={f.name} onChange={set('name')} maxLength={60} placeholder="e.g. LC Collection" className={inputClass} />
            </Field>
          </div>
          <Field label="Shipping charge (₹)" required hint="0 = free shipping">
            <input value={f.shipping_charge} onChange={set('shipping_charge')} required inputMode="numeric" pattern="[0-9]*" placeholder="e.g. 80" className={inputClass} />
          </Field>
          <div className="space-y-3 rounded-2xl border border-line p-3">
            <p className="text-sm font-medium">Price on coded photos <span className="text-xs font-normal text-muted">(optional)</span></p>
            <RuleFromWords f={f} setF={setF} />
            <p className="pt-1 text-xs text-muted">The boxes: take the number after the code, drop some digits, then multiply. Fill only what this code needs.</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Drop first">
                <input value={f.price_drop_first} onChange={set('price_drop_first')} inputMode="numeric" placeholder="0" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Drop last">
                <input value={f.price_drop_last} onChange={set('price_drop_last')} inputMode="numeric" placeholder="0" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Multiply by">
                <input value={f.price_multiplier} onChange={set('price_multiplier')} inputMode="decimal" placeholder="e.g. 2 or 3.5" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Usual digits" hint="for a warning">
                <input value={f.price_digits} onChange={set('price_digits')} inputMode="numeric" placeholder="any" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Starts with" hint="dropped, e.g. 10">
                <input value={f.price_prefix} onChange={set('price_prefix')} inputMode="numeric" placeholder="none" className={`${inputClass} py-3`} />
              </Field>
              <Field label="Number after" hint="e.g. NO for Labella">
                <input value={f.price_number_label} onChange={set('price_number_label')} placeholder="the code" className={`${inputClass} py-3 uppercase`} />
              </Field>
            </div>
            <RulePreview f={f} />
          </div>
          <Field label="Private notes" hint="Only you see this">
            <textarea value={f.admin_note} onChange={set('admin_note')} rows={2} placeholder="Supplier name, contact, how to order from them…" className={inputClass} />
          </Field>
          <label className="flex items-center justify-between rounded-xl bg-white px-4 py-3.5">
            <span>
              <span className="block text-sm font-medium">Show this code to shoppers</span>
              <span className="block text-xs text-muted">Off: shoppers still see the shipping charge, but not the code</span>
            </span>
            <input
              type="checkbox"
              checked={Boolean(Number(f.public))}
              onChange={(e) => setF((x) => ({ ...x, public: e.target.checked ? 1 : 0 }))}
              className="h-6 w-6 accent-wine"
            />
          </label>
        </div>
        <button disabled={busy || !f.code.trim()} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-wine py-4 font-medium text-white disabled:opacity-50">
          {busy && <Spinner />} {isEdit ? 'Save' : 'Add code'}
        </button>
      </form>
    </div>
  )
}

export default function Codes() {
  const toast = useToast()
  const [list, setList] = useState(null)
  const [editing, setEditing] = useState(null) // null | {} (new) | code

  const load = () => api('/api/admin/codes').then((d) => setList(d.codes)).catch((e) => toast(e.message, 'error'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [])

  const remove = async (c) => {
    const msg = c.product_count
      ? `Delete code ${c.code}? Its ${c.product_count} products stay in the shop, just without a code.`
      : `Delete code ${c.code}?`
    if (!window.confirm(msg)) return
    await api(`/api/admin/codes/${c.id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'))
    load()
  }

  return (
    <>
      <TopBar title="Codes" right={<button onClick={() => setEditing({})} className="rounded-full bg-wine px-4 py-2 text-sm font-medium text-white">+ New</button>} />
      <div className="mx-auto max-w-lg px-4 pt-4">
        <p className="mb-4 text-sm text-muted">
          Group jewellery by supplier code (LC, PC, DP…). Each code has its own shipping charge, which shoppers see on the product page and in their WhatsApp message. Codes with a price rule can be added in bulk from coded photos.
        </p>
        {!list ? (
          <div className="flex justify-center py-16 text-wine"><Spinner className="h-8 w-8" /></div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center">
            <p className="font-serif text-xl text-wine-900">No codes yet</p>
            <button onClick={() => setEditing({})} className="mt-4 rounded-full bg-wine px-6 py-3 text-sm font-medium text-white">Add your first code</button>
          </div>
        ) : (
          <ul className="space-y-2">
            {list.map((c) => (
              <li key={c.id} className="rounded-2xl bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="rounded-lg bg-gold-100 px-2.5 py-1 font-semibold text-gold">{c.code}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.name || `${c.code} code`}</p>
                    <p className="text-xs text-muted">
                      {c.shipping_charge === 0 ? 'Free shipping' : `${rupees(c.shipping_charge)} shipping`} · {c.product_count} products
                      {!c.public && ' · code hidden from shoppers'}
                    </p>
                    {c.price_multiplier != null && (
                      <p className="mt-0.5 text-xs text-gold">
                        Price:{' '}
                        {[
                          c.price_number_label ? `number after "${c.price_number_label}"` : '',
                          c.price_prefix ? `after "${c.price_prefix}"` : '',
                          c.price_drop_first ? `drop first ${c.price_drop_first}` : '',
                          c.price_drop_last ? `drop last ${c.price_drop_last}` : '',
                          c.price_multiplier !== 1 ? `× ${c.price_multiplier}` : '',
                        ]
                          .filter(Boolean)
                          .join(', ') || 'as printed'}
                      </p>
                    )}
                    {c.price_rule_text && <p className="mt-0.5 text-xs text-ink/70">“{c.price_rule_text}”</p>}
                    {c.admin_note && <p className="mt-1 line-clamp-2 text-xs text-ink/70">📝 {c.admin_note}</p>}
                  </div>
                </div>
                <div className="mt-2 flex justify-end gap-1 text-sm">
                  <a href={`/admin/?code=${c.id}`} className="px-3 py-1.5 text-wine">Products</a>
                  <button onClick={() => setEditing(c)} className="px-3 py-1.5 text-wine">Edit</button>
                  <button onClick={() => remove(c)} className="px-3 py-1.5 text-red-600">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {editing && <CodeForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
    </>
  )
}
