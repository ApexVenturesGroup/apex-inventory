import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Banner, DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { PurchaseOrderActions } from '@/components/record-actions'
import { StatusBadge } from '@/components/status-badge'
import { formatDate, money, qty } from '@/lib/format'
import { getPurchaseOrder } from '@/lib/queries'

export const metadata = { title: 'Purchase order' }

export default async function PurchaseOrderPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { error?: string }
}) {
  const data = await getPurchaseOrder(params.id)
  if (data.error) return <DatabaseError message={data.error} />
  if (!data.purchaseOrder) notFound()
  const po = data.purchaseOrder
  const warehouseName = po.warehouse ? (po.warehouse.code ? `${po.warehouse.code} · ${po.warehouse.name}` : po.warehouse.name) : 'the warehouse'

  return (
    <div>
      <Link href="/purchase-orders" className="text-sm text-stone-500 hover:text-navy">
        ← Purchase orders
      </Link>
      <div className="mt-3">
        <PageHeader title={po.po_number} description={`${po.supplier?.name ?? 'No supplier'} · ${warehouseName}`}>
          <StatusBadge status={po.status} />
        </PageHeader>
      </div>
      <Banner error={searchParams.error} />
      <PurchaseOrderActions id={po.id} status={po.status} warehouseName={warehouseName} />

      <article className="card p-6">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">Order date</dt>
            <dd className="mt-1">{formatDate(po.order_date)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">Expected</dt>
            <dd className="mt-1">{formatDate(po.expected_date)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">Terms</dt>
            <dd className="mt-1">{po.supplier?.payment_terms || '—'}</dd>
          </div>
        </dl>
        <table className="mt-6 w-full text-sm">
          <thead className="border-y border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="py-2 font-medium">SKU</th>
              <th className="py-2 font-medium">Product</th>
              <th className="py-2 text-right font-medium">Ordered</th>
              <th className="py-2 text-right font-medium">Received</th>
              <th className="py-2 text-right font-medium">Cost</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {po.lines.map((line) => (
              <tr key={line.id} className="border-b border-stone-100">
                <td className="py-2 font-mono text-xs">{line.sku}</td>
                <td className="py-2">{line.name}</td>
                <td className="py-2 text-right tabular-nums">{qty(line.quantity)}</td>
                <td className="py-2 text-right tabular-nums">{qty(line.received_quantity)}</td>
                <td className="py-2 text-right tabular-nums">{money(line.unit_cost)}</td>
                <td className="py-2 text-right tabular-nums">{money(line.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex justify-end">
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-stone-500">Total</p>
            <p className="text-2xl font-semibold tabular-nums text-navy">{money(po.total)}</p>
            <p className="text-xs text-stone-500">Received {money(po.receivedValue)}</p>
          </div>
        </div>
        {po.notes ? <p className="mt-6 whitespace-pre-line text-sm text-stone-600">{po.notes}</p> : null}
      </article>

      {po.payments && po.payments.length > 0 ? (
        <section className="mt-4">
          <h2 className="mb-2 text-sm font-semibold text-navy">Supplier payments</h2>
          <ul className="card divide-y divide-stone-100">
            {po.payments.map((payment) => (
              <li key={payment.id} className="flex justify-between px-4 py-3 text-sm">
                <span>{formatDate(payment.payment_date)}</span>
                <span className="tabular-nums">{money(payment.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
