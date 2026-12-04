'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { adjustStock, saveProduct, transferStock } from '@/app/actions/inventory'
import { Dialog } from '@/components/dialog'
import { describeMovement, money, qty, reorderThreshold } from '@/lib/format'
import type { InventoryRow, MovementView, Product, Warehouse } from '@/lib/types'

type ProductDraft = {
  id?: string
  sku: string
  name: string
  description: string
  cost: string
  price: string
  serialTracked: boolean
  isActive: boolean
  reorderPoint: string
}

function emptyDraft(supportsReorder: boolean): ProductDraft {
  return {
    sku: '',
    name: '',
    description: '',
    cost: '0',
    price: '0',
    serialTracked: false,
    isActive: true,
    reorderPoint: supportsReorder ? '5' : '',
  }
}

function draftFrom(product: Product): ProductDraft {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    description: product.description ?? '',
    cost: String(product.cost),
    price: String(product.price),
    serialTracked: product.serial_tracked,
    isActive: product.is_active,
    reorderPoint: product.reorder_point == null ? '' : String(product.reorder_point),
  }
}

export function InventoryBrowser({
  warehouses,
  inventory,
  movements,
  supportsReorder,
}: {
  warehouses: Warehouse[]
  inventory: InventoryRow[]
  movements: MovementView[]
  supportsReorder: boolean
}) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [product, setProduct] = useState<ProductDraft | null>(null)
  const [adjust, setAdjust] = useState<Product | null>(null)
  const [transfer, setTransfer] = useState<Product | null>(null)

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return inventory.filter((row) => {
      if (!showInactive && !row.product.is_active) return false
      if (!needle) return true
      return `${row.product.sku} ${row.product.name} ${row.product.description ?? ''}`.toLowerCase().includes(needle)
    })
  }, [inventory, query, showInactive])

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          className="field max-w-sm"
          placeholder="Search SKU or name"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search products"
        />
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} />
          Show inactive
        </label>
        <button type="button" className="btn btn-primary ml-auto" onClick={() => setProduct(emptyDraft(supportsReorder))}>
          Add product
        </button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3 font-medium">SKU</th>
              <th className="px-3 py-3 font-medium">Product</th>
              {warehouses.map((warehouse) => (
                <th key={warehouse.id} className="px-3 py-3 text-right font-medium">
                  {warehouse.code || warehouse.name}
                </th>
              ))}
              <th className="px-3 py-3 text-right font-medium">Total</th>
              <th className="px-3 py-3 text-right font-medium">Value</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const threshold = reorderThreshold(row.product.reorder_point)
              return (
                <tr key={row.product.id} className={`border-b border-stone-100 last:border-0 ${row.product.is_active ? '' : 'opacity-60'}`}>
                  <td className="px-4 py-3 font-mono text-xs">{row.product.sku}</td>
                  <td className="px-3 py-3">
                    <div className="font-medium text-navy">{row.product.name}</div>
                    <div className="text-xs text-stone-500">
                      Cost {money(row.product.cost)} · Price {money(row.product.price)}
                      {row.product.serial_tracked ? ' · Serial' : ''}
                      {row.product.is_active ? '' : ' · Inactive'}
                    </div>
                  </td>
                  {warehouses.map((warehouse) => {
                    const cell = row.cells[warehouse.id] ?? { quantity: 0, tracked: false }
                    const low = cell.tracked && cell.quantity <= threshold
                    const out = cell.tracked && cell.quantity <= 0
                    return (
                      <td
                        key={warehouse.id}
                        className={`px-3 py-3 text-right tabular-nums ${out ? 'font-semibold text-red-700' : low ? 'font-semibold text-amber-800' : cell.tracked ? '' : 'text-stone-400'}`}
                      >
                        {qty(cell.quantity)}
                      </td>
                    )
                  })}
                  <td className="px-3 py-3 text-right font-medium tabular-nums">{qty(row.total)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{money(row.value)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button type="button" className="btn btn-ghost px-2 py-1" onClick={() => setProduct(draftFrom(row.product))}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-ghost px-2 py-1" onClick={() => setAdjust(row.product)}>
                        Adjust
                      </button>
                      <button type="button" className="btn btn-ghost px-2 py-1" onClick={() => setTransfer(row.product)}>
                        Transfer
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6 + warehouses.length} className="px-4 py-10 text-center text-sm text-stone-500">
                  No products match.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-stone-500">
        Amber numbers are at or below the reorder point{supportsReorder ? '' : ' (5 until you run the second SQL file)'}. Red means none on hand.
        Stock value uses the cost on the product.
      </p>

      {movements.length ? (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-navy">Recent stock activity</h2>
          <ul className="card divide-y divide-stone-100">
            {movements.map((movement) => (
              <li key={movement.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                <span>{describeMovement(movement)}</span>
                <span className="text-xs text-stone-500">{new Date(movement.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {product ? (
        <ProductDialog
          draft={product}
          supportsReorder={supportsReorder}
          onClose={() => setProduct(null)}
          onSaved={() => {
            setProduct(null)
            router.refresh()
          }}
        />
      ) : null}
      {adjust ? (
        <AdjustDialog
          product={adjust}
          warehouses={warehouses.filter((warehouse) => warehouse.is_active)}
          onClose={() => setAdjust(null)}
          onSaved={() => {
            setAdjust(null)
            router.refresh()
          }}
        />
      ) : null}
      {transfer ? (
        <TransferDialog
          product={transfer}
          warehouses={warehouses.filter((warehouse) => warehouse.is_active)}
          onClose={() => setTransfer(null)}
          onSaved={() => {
            setTransfer(null)
            router.refresh()
          }}
        />
      ) : null}
    </div>
  )
}

function ProductDialog({
  draft,
  supportsReorder,
  onClose,
  onSaved,
}: {
  draft: ProductDraft
  supportsReorder: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState(draft)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    setError(null)
    startTransition(async () => {
      const result = await saveProduct({
        id: form.id,
        sku: form.sku,
        name: form.name,
        description: form.description,
        cost: Number(form.cost),
        price: Number(form.price),
        serialTracked: form.serialTracked,
        isActive: form.isActive,
        reorderPoint: supportsReorder ? Number(form.reorderPoint) : null,
        supportsReorder,
      })
      if (result.error) setError(result.error)
      else onSaved()
    })
  }

  return (
    <Dialog title={form.id ? 'Edit product' : 'Add product'} onClose={onClose}>
      <div className="grid gap-3">
        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">SKU</span>
          <input className="field font-mono" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} autoFocus />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Name</span>
          <input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Description</span>
          <textarea className="field" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Cost</span>
            <input className="field" inputMode="decimal" value={form.cost} onChange={(event) => setForm({ ...form, cost: event.target.value })} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Price</span>
            <input className="field" inputMode="decimal" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
          </label>
        </div>
        {supportsReorder ? (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-500">Reorder point</span>
            <input
              className="field"
              inputMode="decimal"
              value={form.reorderPoint}
              onChange={(event) => setForm({ ...form, reorderPoint: event.target.value })}
            />
            <span className="mt-1 block text-xs text-stone-500">Flag a warehouse when its on-hand count is this number or lower.</span>
          </label>
        ) : null}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} />
          Active
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.serialTracked} onChange={(event) => setForm({ ...form, serialTracked: event.target.checked })} />
          Serial tracked
        </label>
        <p className="text-xs text-stone-500">Serial numbers are saved as a flag only. This version does not ask for individual serials.</p>
        <button type="button" className="btn btn-primary" disabled={pending} onClick={save}>
          {pending ? 'Saving…' : 'Save product'}
        </button>
      </div>
    </Dialog>
  )
}

function AdjustDialog({
  product,
  warehouses,
  onClose,
  onSaved,
}: {
  product: Product
  warehouses: Warehouse[]
  onClose: () => void
  onSaved: () => void
}) {
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? '')
  const [direction, setDirection] = useState<'add' | 'remove'>('add')
  const [quantity, setQuantity] = useState('1')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    setError(null)
    startTransition(async () => {
      const result = await adjustStock({ productId: product.id, warehouseId, direction, quantity: Number(quantity), notes })
      if (result.error) setError(result.error)
      else onSaved()
    })
  }

  return (
    <Dialog title={`Adjust ${product.sku}`} onClose={onClose}>
      <div className="grid gap-3">
        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={direction === 'add' ? 'btn btn-primary' : 'btn btn-ghost'} onClick={() => setDirection('add')}>
            Add stock
          </button>
          <button type="button" className={direction === 'remove' ? 'btn btn-primary' : 'btn btn-ghost'} onClick={() => setDirection('remove')}>
            Remove stock
          </button>
        </div>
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
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Quantity</span>
          <input className="field" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Note</span>
          <input className="field" value={notes} placeholder="Optional" onChange={(event) => setNotes(event.target.value)} />
        </label>
        <button type="button" className="btn btn-primary" disabled={pending} onClick={save}>
          {pending ? 'Saving…' : 'Save adjustment'}
        </button>
      </div>
    </Dialog>
  )
}

function TransferDialog({
  product,
  warehouses,
  onClose,
  onSaved,
}: {
  product: Product
  warehouses: Warehouse[]
  onClose: () => void
  onSaved: () => void
}) {
  const [fromWarehouseId, setFromWarehouseId] = useState(warehouses[0]?.id ?? '')
  const [toWarehouseId, setToWarehouseId] = useState(warehouses[1]?.id ?? warehouses[0]?.id ?? '')
  const [quantity, setQuantity] = useState('1')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    setError(null)
    startTransition(async () => {
      const result = await transferStock({ productId: product.id, fromWarehouseId, toWarehouseId, quantity: Number(quantity), notes })
      if (result.error) setError(result.error)
      else onSaved()
    })
  }

  return (
    <Dialog title={`Transfer ${product.sku}`} onClose={onClose}>
      <div className="grid gap-3">
        {warehouses.length < 2 ? <p className="text-sm text-stone-600">You need two warehouses to transfer stock.</p> : null}
        {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">From</span>
          <select className="field" value={fromWarehouseId} onChange={(event) => setFromWarehouseId(event.target.value)}>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.code ? `${warehouse.code} · ${warehouse.name}` : warehouse.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">To</span>
          <select className="field" value={toWarehouseId} onChange={(event) => setToWarehouseId(event.target.value)}>
            {warehouses.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.code ? `${warehouse.code} · ${warehouse.name}` : warehouse.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Quantity</span>
          <input className="field" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Note</span>
          <input className="field" value={notes} placeholder="Optional" onChange={(event) => setNotes(event.target.value)} />
        </label>
        <button type="button" className="btn btn-primary" disabled={pending || warehouses.length < 2} onClick={save}>
          {pending ? 'Saving…' : 'Transfer'}
        </button>
      </div>
    </Dialog>
  )
}
