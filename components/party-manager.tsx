'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteCustomer, deleteSupplier, saveCustomer, saveSupplier } from '@/app/actions/parties'
import { Dialog } from '@/components/dialog'
import { PAYMENT_TERMS } from '@/lib/constants'
import type { Customer, Supplier } from '@/lib/types'

type Mode = 'customer' | 'supplier'

type Draft = {
  id?: string
  name: string
  email: string
  phone: string
  billingAddress: string
  shippingAddress: string
  address: string
  paymentTerms: string
}

function emptyDraft(): Draft {
  return { name: '', email: '', phone: '', billingAddress: '', shippingAddress: '', address: '', paymentTerms: 'Net 30' }
}

function isCustomer(record: Customer | Supplier): record is Customer {
  return 'billing_address' in record
}

export function PartyManager({ mode, records }: { mode: Mode; records: Array<Customer | Supplier> }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const noun = mode === 'customer' ? 'customer' : 'supplier'

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return records
    return records.filter((record) => `${record.name} ${record.email ?? ''} ${record.phone ?? ''}`.toLowerCase().includes(needle))
  }, [records, query])

  function edit(record: Customer | Supplier) {
    setDraft({
      id: record.id,
      name: record.name,
      email: record.email ?? '',
      phone: record.phone ?? '',
      billingAddress: isCustomer(record) ? record.billing_address ?? '' : '',
      shippingAddress: isCustomer(record) ? record.shipping_address ?? '' : '',
      address: isCustomer(record) ? '' : record.address ?? '',
      paymentTerms: record.payment_terms || 'Net 30',
    })
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        <input className="field max-w-sm" placeholder={`Search ${noun}s`} value={query} aria-label={`Search ${noun}s`} onChange={(event) => setQuery(event.target.value)} />
        <button type="button" className="btn btn-primary ml-auto" onClick={() => setDraft(emptyDraft())}>
          Add {noun}
        </button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-3 py-3 font-medium">Email</th>
              <th className="px-3 py-3 font-medium">Phone</th>
              <th className="px-3 py-3 font-medium">Terms</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {visible.map((record) => (
              <tr key={record.id} className="border-b border-stone-100 last:border-0">
                <td className="px-4 py-3 font-medium text-navy">{record.name}</td>
                <td className="px-3 py-3">{record.email || '—'}</td>
                <td className="px-3 py-3">{record.phone || '—'}</td>
                <td className="px-3 py-3">{record.payment_terms || '—'}</td>
                <td className="px-4 py-3 text-right">
                  <button type="button" className="btn btn-ghost px-2 py-1" onClick={() => edit(record)}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-stone-500">
                  No {noun}s yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {draft ? (
        <PartyDialog
          mode={mode}
          draft={draft}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setDraft(null)
            router.refresh()
          }}
        />
      ) : null}
    </div>
  )
}

function PartyDialog({
  mode,
  draft,
  onClose,
  onSaved,
}: {
  mode: Mode
  draft: Draft
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState(draft)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const noun = mode === 'customer' ? 'customer' : 'supplier'

  function save() {
    setError(null)
    startTransition(async () => {
      const result =
        mode === 'customer'
          ? await saveCustomer({
              id: form.id,
              name: form.name,
              email: form.email,
              phone: form.phone,
              billingAddress: form.billingAddress,
              shippingAddress: form.shippingAddress,
              paymentTerms: form.paymentTerms,
            })
          : await saveSupplier({
              id: form.id,
              name: form.name,
              email: form.email,
              phone: form.phone,
              address: form.address,
              paymentTerms: form.paymentTerms,
            })
      if (result.error) setError(result.error)
      else onSaved()
    })
  }

  function remove() {
    if (!form.id) return
    if (!window.confirm(`Delete this ${noun}?`)) return
    setError(null)
    startTransition(async () => {
      const result = mode === 'customer' ? await deleteCustomer(form.id!) : await deleteSupplier(form.id!)
      if (result.error) setError(result.error)
      else onSaved()
    })
  }

  return (
    <Dialog title={form.id ? `Edit ${noun}` : `Add ${noun}`} onClose={onClose}>
      <div className="grid gap-3">
        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Name</span>
          <input className="field" value={form.name} autoFocus onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Email</span>
            <input className="field" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Phone</span>
            <input className="field" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </label>
        </div>
        {mode === 'customer' ? (
          <>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-stone-500">Billing address</span>
              <textarea className="field" value={form.billingAddress} onChange={(event) => setForm({ ...form, billingAddress: event.target.value })} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-stone-500">Shipping address</span>
              <textarea className="field" value={form.shippingAddress} onChange={(event) => setForm({ ...form, shippingAddress: event.target.value })} />
            </label>
          </>
        ) : (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Address</span>
            <textarea className="field" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Payment terms</span>
          <select className="field" value={form.paymentTerms} onChange={(event) => setForm({ ...form, paymentTerms: event.target.value })}>
            {PAYMENT_TERMS.map((term) => (
              <option key={term}>{term}</option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <button type="button" className="btn btn-primary" disabled={pending} onClick={save}>
            {pending ? 'Saving…' : `Save ${noun}`}
          </button>
          {form.id ? (
            <button type="button" className="btn btn-danger" disabled={pending} onClick={remove}>
              Delete
            </button>
          ) : null}
        </div>
      </div>
    </Dialog>
  )
}
