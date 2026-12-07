'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { StatusBadge } from '@/components/status-badge'
import { formatDate, money, sourceLabel } from '@/lib/format'
import type { InvoiceSummary, PoSummary } from '@/lib/types'

export function InvoiceList({ invoices }: { invoices: InvoiceSummary[] }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'open' | 'overdue' | 'paid' | 'draft' | 'all'>('open')
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return invoices.filter((invoice) => {
      if (filter === 'open' && invoice.status !== 'sent') return false
      if (filter === 'overdue' && !invoice.overdue) return false
      if (filter === 'paid' && invoice.status !== 'paid') return false
      if (filter === 'draft' && invoice.status !== 'draft') return false
      if (!needle) return true
      return `${invoice.invoice_number} ${invoice.customer_name} ${sourceLabel(invoice.source)}`.toLowerCase().includes(needle)
    })
  }, [invoices, query, filter])

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="field max-w-sm" placeholder="Search number or customer" aria-label="Search invoices" value={query} onChange={(event) => setQuery(event.target.value)} />
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={[
            ['open', 'Open'],
            ['overdue', 'Overdue'],
            ['paid', 'Paid'],
            ['draft', 'Drafts'],
            ['all', 'All'],
          ]}
        />
      </div>
      <DocumentTable
        rows={rows}
        empty={filter === 'open' ? 'No open invoices.' : 'No invoices match.'}
        columns={['Invoice', 'Customer', 'Date', 'Due', 'Channel', 'Status', 'Total']}
        render={(invoice: InvoiceSummary) => (
          <>
            <td className="px-4 py-3 font-medium">
              <Link className="text-navy hover:underline" href={`/invoices/${invoice.id}`}>
                {invoice.invoice_number}
              </Link>
            </td>
            <td className="px-3 py-3">{invoice.customer_name}</td>
            <td className="px-3 py-3">{formatDate(invoice.invoice_date)}</td>
            <td className="px-3 py-3">{formatDate(invoice.due_date)}</td>
            <td className="px-3 py-3">{sourceLabel(invoice.source)}</td>
            <td className="px-3 py-3">
              <StatusBadge status={invoice.status} overdue={invoice.overdue} />
            </td>
            <td className="px-4 py-3 text-right tabular-nums">{money(invoice.total)}</td>
          </>
        )}
      />
    </div>
  )
}

export function PurchaseOrderList({ purchaseOrders }: { purchaseOrders: PoSummary[] }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'open' | 'received' | 'draft' | 'all'>('open')
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return purchaseOrders.filter((po) => {
      if (filter === 'open' && po.status !== 'ordered' && po.status !== 'partial') return false
      if (filter === 'received' && po.status !== 'received') return false
      if (filter === 'draft' && po.status !== 'draft') return false
      if (!needle) return true
      return `${po.po_number} ${po.supplier_name} ${po.warehouse_name}`.toLowerCase().includes(needle)
    })
  }, [purchaseOrders, query, filter])

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input className="field max-w-sm" placeholder="Search number or supplier" aria-label="Search purchase orders" value={query} onChange={(event) => setQuery(event.target.value)} />
        <FilterPills
          value={filter}
          onChange={setFilter}
          options={[
            ['open', 'Open'],
            ['received', 'Received'],
            ['draft', 'Drafts'],
            ['all', 'All'],
          ]}
        />
      </div>
      <DocumentTable
        rows={rows}
        empty={filter === 'open' ? 'No open purchase orders.' : 'No purchase orders match.'}
        columns={['PO', 'Supplier', 'Warehouse', 'Date', 'Expected', 'Status', 'Total']}
        render={(po: PoSummary) => (
          <>
            <td className="px-4 py-3 font-medium">
              <Link className="text-navy hover:underline" href={`/purchase-orders/${po.id}`}>
                {po.po_number}
              </Link>
            </td>
            <td className="px-3 py-3">{po.supplier_name}</td>
            <td className="px-3 py-3">{po.warehouse_name}</td>
            <td className="px-3 py-3">{formatDate(po.order_date)}</td>
            <td className="px-3 py-3">{formatDate(po.expected_date)}</td>
            <td className="px-3 py-3">
              <StatusBadge status={po.status} overdue={po.overdue} />
            </td>
            <td className="px-4 py-3 text-right tabular-nums">{money(po.total)}</td>
          </>
        )}
      />
    </div>
  )
}

function FilterPills<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (value: T) => void
  options: Array<[T, string]>
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${value === id ? 'bg-navy text-white' : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50'}`}
          onClick={() => onChange(id)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function DocumentTable<T extends { id: string }>({
  rows,
  columns,
  empty,
  render,
}: {
  rows: T[]
  columns: string[]
  empty: string
  render: (row: T) => React.ReactNode
}) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
          <tr>
            {columns.map((column) => (
              <th key={column} className={`px-3 py-3 font-medium first:px-4 last:px-4 ${column === 'Total' ? 'text-right' : ''}`}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-stone-100 last:border-0">
              {render(row)}
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-stone-500">
                {empty}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  )
}
