'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createInvoice } from '@/app/actions/sales'
import { createPurchaseOrder } from '@/app/actions/purchasing'
import { saveCustomer, saveSupplier } from '@/app/actions/parties'
import { ComboBox, type ComboOption } from '@/components/combo-box'
import { SOURCES } from '@/lib/constants'
import { addDays, lineAmount, money, termsToDays, todayISO } from '@/lib/format'
import type { Product, Warehouse } from '@/lib/types'

type Party = { id: string; name: string; payment_terms: string | null }

type Line = { key: string; productId: string; quantity: string; amount: string }

function blankLine(): Line {
  return { key: crypto.randomUUID(), productId: '', quantity: '1', amount: '' }
}

export function DocumentForm({
  mode,
  parties,
  warehouses,
  products,
}: {
  mode: 'invoice' | 'po'
  parties: Party[]
  warehouses: Warehouse[]
  products: Product[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [creatingParty, setCreatingParty] = useState(false)
  const [partyList, setPartyList] = useState(parties)
  const [partyId, setPartyId] = useState('')
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? '')
  const [source, setSource] = useState('wholesale')
  const [docDate, setDocDate] = useState(todayISO())
  const [secondaryDate, setSecondaryDate] = useState(mode === 'invoice' ? addDays(todayISO(), 30) : '')
  const [dueTouched, setDueTouched] = useState(false)
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<Line[]>([blankLine()])
  const productRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const qtyRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const amountRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const pendingFocus = useRef<string | null>(null)

  useEffect(() => {
    if (!pendingFocus.current) return
    productRefs.current[pendingFocus.current]?.focus()
    pendingFocus.current = null
  }, [lines])

  const partyOptions: ComboOption[] = partyList.map((party) => ({ id: party.id, label: party.name, keywords: party.name }))
  const productOptions: ComboOption[] = useMemo(
    () =>
      products.map((product) => ({
        id: product.id,
        label: product.name,
        meta: product.sku,
        keywords: `${product.sku} ${product.name}`,
        aside: money(mode === 'invoice' ? product.price : product.cost),
      })),
    [products, mode],
  )

  function focusFirstProduct() {
    const first = lines[0]
    if (first && !first.productId) productRefs.current[first.key]?.focus()
  }

  function applyTerms(id: string) {
    setPartyId(id)
    if (mode !== 'invoice' || dueTouched) return
    const party = partyList.find((item) => item.id === id)
    setSecondaryDate(addDays(docDate, termsToDays(party?.payment_terms)))
  }

  async function createParty(name: string) {
    setCreatingParty(true)
    setError(null)
    const result =
      mode === 'invoice'
        ? await saveCustomer({ name, paymentTerms: 'Net 30' })
        : await saveSupplier({ name, paymentTerms: 'Net 30' })
    setCreatingParty(false)
    if (result.error || !result.id) {
      setError(result.error ?? 'Could not save that name.')
      return
    }
    const created = { id: result.id, name, payment_terms: 'Net 30' }
    setPartyList((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)))
    setPartyId(result.id)
    if (mode === 'invoice' && !dueTouched) setSecondaryDate(addDays(docDate, 30))
    focusFirstProduct()
  }

  function chooseProduct(key: string, productId: string) {
    const product = products.find((item) => item.id === productId)
    setLines((current) =>
      current.map((line) =>
        line.key === key
          ? {
              ...line,
              productId,
              amount: product ? String(mode === 'invoice' ? product.price : product.cost) : line.amount,
            }
          : line,
      ),
    )
    window.setTimeout(() => {
      qtyRefs.current[key]?.focus()
      qtyRefs.current[key]?.select()
    }, 0)
  }

  function addLine(afterKey: string) {
    const line = blankLine()
    pendingFocus.current = line.key
    setLines((current) => {
      const index = current.findIndex((item) => item.key === afterKey)
      const next = current.slice()
      next.splice(index + 1, 0, line)
      return next
    })
  }

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  function removeLine(key: string) {
    setLines((current) => (current.length === 1 ? [blankLine()] : current.filter((line) => line.key !== key)))
  }

  const total = lines.reduce((sum, line) => {
    const quantity = Number(line.quantity)
    const amount = Number(line.amount)
    if (!line.productId || !Number.isFinite(quantity) || !Number.isFinite(amount)) return sum
    return sum + lineAmount(quantity, amount)
  }, 0)

  function save(confirm: boolean) {
    setError(null)
    const payload = {
      partyId,
      warehouseId,
      docDate,
      secondaryDate,
      source,
      notes,
      confirm,
      lines: lines
        .filter((line) => line.productId)
        .map((line) => ({
          productId: line.productId,
          quantity: Number(line.quantity),
          unitAmount: Number(line.amount),
        })),
    }
    startTransition(async () => {
      const result = mode === 'invoice' ? await createInvoice(payload) : await createPurchaseOrder(payload)
      if (result.error) {
        setError(result.error)
        if (result.id) {
          router.push(`${mode === 'invoice' ? '/invoices' : '/purchase-orders'}/${result.id}?error=${encodeURIComponent(result.error)}`)
        }
        return
      }
      if (result.id) router.push(`${mode === 'invoice' ? '/invoices' : '/purchase-orders'}/${result.id}`)
    })
  }

  if (!warehouses.length) {
    return <p className="text-sm text-stone-600">Add a warehouse in Supabase before creating documents.</p>
  }
  if (!products.length) {
    return <p className="text-sm text-stone-600">Add a product on the Inventory page before creating documents.</p>
  }

  const partyLabel = mode === 'invoice' ? 'Customer' : 'Supplier'
  const amountLabel = mode === 'invoice' ? 'Price' : 'Cost'

  return (
    <div
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault()
          if (!pending) save(true)
        }
      }}
    >
      {error ? (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </p>
      ) : null}

      <div className="card p-4 md:p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <ComboBox
            label={partyLabel}
            placeholder={`Search or add a ${partyLabel.toLowerCase()}`}
            options={partyOptions}
            value={partyId}
            onChange={applyTerms}
            onPicked={focusFirstProduct}
            onCreate={createParty}
            creating={creatingParty}
            autoFocus
          />
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Warehouse</span>
            <select className="field" value={warehouseId} onChange={(event) => setWarehouseId(event.target.value)}>
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code ? `${warehouse.code} · ${warehouse.name}` : warehouse.name}
                </option>
              ))}
            </select>
          </label>
          {mode === 'invoice' ? (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-stone-500">Channel</span>
              <select className="field" value={source} onChange={(event) => setSource(event.target.value)}>
                {SOURCES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-stone-500">Expected</span>
              <input className="field" type="date" value={secondaryDate} onChange={(event) => setSecondaryDate(event.target.value)} />
            </label>
          )}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Date</span>
            <input
              className="field"
              type="date"
              value={docDate}
              onChange={(event) => {
                const next = event.target.value
                setDocDate(next)
                if (mode === 'invoice' && !dueTouched && partyId) {
                  const party = partyList.find((item) => item.id === partyId)
                  setSecondaryDate(addDays(next, termsToDays(party?.payment_terms)))
                }
              }}
            />
          </label>
          {mode === 'invoice' ? (
            <label className="block md:col-span-1">
              <span className="mb-1 block text-xs font-medium text-stone-500">Due</span>
              <input
                className="field"
                type="date"
                value={secondaryDate}
                onChange={(event) => {
                  setDueTouched(true)
                  setSecondaryDate(event.target.value)
                }}
              />
            </label>
          ) : null}
        </div>

        <div className="mt-5">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_6.5rem_2.5rem] gap-2 px-1 pb-2 text-xs font-medium text-stone-500">
              <span>Product</span>
              <span className="text-right">Qty</span>
              <span className="text-right">{amountLabel}</span>
              <span className="text-right">Amount</span>
              <span />
            </div>
            <div className="space-y-2">
              {lines.map((line) => {
                const quantity = Number(line.quantity)
                const amount = Number(line.amount)
                const lineTotal =
                  line.productId && Number.isFinite(quantity) && Number.isFinite(amount) ? lineAmount(quantity, amount) : 0
                return (
                  <div key={line.key} className="grid grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_6.5rem_2.5rem] items-start gap-2">
                    <ComboBox
                      ref={(node) => {
                        productRefs.current[line.key] = node
                      }}
                      label=""
                      placeholder="SKU or name"
                      options={productOptions}
                      value={line.productId}
                      onChange={(productId) => chooseProduct(line.key, productId)}
                    />
                    <input
                      ref={(node) => {
                        qtyRefs.current[line.key] = node
                      }}
                      className="field text-right tabular-nums"
                      inputMode="decimal"
                      aria-label="Quantity"
                      value={line.quantity}
                      onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                      onFocus={(event) => event.target.select()}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          amountRefs.current[line.key]?.focus()
                          amountRefs.current[line.key]?.select()
                        }
                      }}
                    />
                    <input
                      ref={(node) => {
                        amountRefs.current[line.key] = node
                      }}
                      className="field text-right tabular-nums"
                      inputMode="decimal"
                      aria-label={amountLabel}
                      value={line.amount}
                      onChange={(event) => updateLine(line.key, { amount: event.target.value })}
                      onFocus={(event) => event.target.select()}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          const index = lines.findIndex((item) => item.key === line.key)
                          const next = lines[index + 1]
                          if (next) productRefs.current[next.key]?.focus()
                          else addLine(line.key)
                        }
                      }}
                    />
                    <div className="pt-2 text-right text-sm tabular-nums text-stone-700">{line.productId ? money(lineTotal) : ''}</div>
                    <button
                      type="button"
                      className="mt-1 rounded-md px-2 py-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                      aria-label="Remove line"
                      onClick={() => removeLine(line.key)}
                    >
                      ×
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <button type="button" className="btn btn-ghost mt-3" onClick={() => addLine(lines[lines.length - 1]?.key ?? '')}>
          Add line
        </button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Notes</span>
          <textarea className="field min-h-24" value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        <div className="card flex flex-col justify-between p-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Total</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-navy">{money(total)}</p>
          </div>
          <p className="mt-3 text-xs text-stone-500">Enter on a price adds the next line. Ctrl+Enter saves.</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary px-5 py-2.5 text-base" disabled={pending} onClick={() => save(true)}>
          {pending ? 'Saving…' : mode === 'invoice' ? 'Save invoice' : 'Save purchase order'}
        </button>
        <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => save(false)}>
          Save draft
        </button>
      </div>
    </div>
  )
}
