import Link from 'next/link'
import { COMPANY } from '@/lib/constants'
import { formatDate, money, qty, sourceLabel } from '@/lib/format'
import type { Customer, Warehouse } from '@/lib/types'

export type InvoiceSheetData = {
  id: string
  invoice_number: string
  status: string
  invoice_date: string
  due_date: string | null
  source: string
  notes: string | null
  customer: Customer | null
  warehouse: Warehouse | null
  lines: Array<{
    id: string
    sku: string
    name: string
    quantity: number
    unit_price: number
    amount: number
  }>
  total: number
}

export function InvoiceSheet({ invoice, showBack = false }: { invoice: InvoiceSheetData; showBack?: boolean }) {
  const warehouse = invoice.warehouse
    ? invoice.warehouse.code
      ? `${invoice.warehouse.code} · ${invoice.warehouse.name}`
      : invoice.warehouse.name
    : '—'

  return (
    <article className="mx-auto max-w-3xl bg-white p-8 shadow-card print:max-w-none print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b border-stone-200 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brass">{COMPANY.tagline}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-navy">{COMPANY.name}</h1>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Invoice</p>
          <p className="font-mono text-xl text-navy">{invoice.invoice_number}</p>
        </div>
      </header>

      <div className="grid gap-6 py-6 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Bill to</p>
          <p className="mt-1 font-medium text-navy">{invoice.customer?.name ?? '—'}</p>
          {invoice.customer?.email ? <p className="text-sm text-stone-600">{invoice.customer.email}</p> : null}
          {invoice.customer?.phone ? <p className="text-sm text-stone-600">{invoice.customer.phone}</p> : null}
          {invoice.customer?.billing_address ? (
            <p className="mt-1 whitespace-pre-line text-sm text-stone-600">{invoice.customer.billing_address}</p>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:justify-self-end">
          <dt className="text-stone-500">Invoice date</dt>
          <dd className="text-right">{formatDate(invoice.invoice_date)}</dd>
          <dt className="text-stone-500">Due</dt>
          <dd className="text-right">{formatDate(invoice.due_date)}</dd>
          <dt className="text-stone-500">Terms</dt>
          <dd className="text-right">{invoice.customer?.payment_terms || '—'}</dd>
          <dt className="text-stone-500">Channel</dt>
          <dd className="text-right">{sourceLabel(invoice.source)}</dd>
          <dt className="text-stone-500">Ships from</dt>
          <dd className="text-right">{warehouse}</dd>
        </dl>
      </div>

      <table className="w-full text-sm">
        <thead className="border-y border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
          <tr>
            <th className="py-2 font-medium">SKU</th>
            <th className="py-2 font-medium">Description</th>
            <th className="py-2 text-right font-medium">Qty</th>
            <th className="py-2 text-right font-medium">Price</th>
            <th className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => (
            <tr key={line.id} className="border-b border-stone-100">
              <td className="py-2 font-mono text-xs">{line.sku}</td>
              <td className="py-2">{line.name}</td>
              <td className="py-2 text-right tabular-nums">{qty(line.quantity)}</td>
              <td className="py-2 text-right tabular-nums">{money(line.unit_price)}</td>
              <td className="py-2 text-right tabular-nums">{money(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <div className="w-56">
          <div className="flex items-baseline justify-between border-t border-navy pt-3">
            <span className="text-sm font-medium text-stone-600">Total</span>
            <span className="text-2xl font-semibold tabular-nums text-navy">{money(invoice.total)}</span>
          </div>
        </div>
      </div>

      {invoice.notes ? (
        <p className="mt-8 whitespace-pre-line text-sm text-stone-600">
          <span className="font-medium text-stone-800">Notes. </span>
          {invoice.notes}
        </p>
      ) : null}
      <p className="mt-8 text-sm text-stone-500">Thank you for your business.</p>
      {showBack ? (
        <p className="no-print mt-6 text-sm">
          <Link href={`/invoices/${invoice.id}`} className="text-navy hover:underline">
            Back to invoice
          </Link>
        </p>
      ) : null}
    </article>
  )
}
