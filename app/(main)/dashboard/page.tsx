import Link from 'next/link'
import { DatabaseError } from '@/components/feedback'
import { StatusBadge } from '@/components/status-badge'
import { describeMovement, formatDate, greeting, money, qty } from '@/lib/format'
import { getDashboard } from '@/lib/queries'

export const metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const data = await getDashboard()
  if (data.error) return <DatabaseError message={data.error} />

  const low = [...data.lowStock].sort((a, b) => a.onHand - b.onHand)

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-stone-500">{greeting()}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-navy">Apex Ventures</h1>
          <p className="mt-1 text-sm text-stone-600">Stock, invoices, and purchase orders in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/invoices/new" className="btn btn-primary px-4 py-2.5">
            New invoice
          </Link>
          <Link href="/purchase-orders/new" className="btn btn-ghost px-4 py-2.5">
            New purchase order
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Stock value" value={money(data.stockValue)} detail="On-hand × product cost" />
        <Stat label="Open invoices" value={money(data.openAr)} detail="Unpaid customer invoices" />
        <Stat label="Overdue" value={money(data.overdueAr)} detail="Past the due date" />
        <Stat label="Open purchase orders" value={money(data.openPoValue)} detail="Not yet received" />
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy">Stock by warehouse</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {data.warehouseValues.map((item) => (
          <div key={item.warehouse.id} className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brass">{item.warehouse.code || 'Warehouse'}</p>
            <p className="mt-1 font-medium text-navy">{item.warehouse.name}</p>
            <p className="mt-3 text-xl font-semibold tabular-nums">{money(item.value)}</p>
            <p className="text-xs text-stone-500">{qty(item.units)} on hand</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-navy">Low stock</h2>
            <Link href="/inventory" className="text-sm text-navy hover:underline">
              Inventory
            </Link>
          </div>
          <div className="card overflow-hidden">
            {low.length === 0 ? (
              <p className="px-4 py-8 text-sm text-stone-500">Nothing is running low.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {low.slice(0, 8).map((item) => (
                  <li key={`${item.product.id}-${item.warehouse.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span>
                      <span className="font-medium text-navy">{item.product.name}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">
                        {item.product.sku} · {item.warehouse.code || item.warehouse.name}
                      </span>
                    </span>
                    <span className={`tabular-nums font-semibold ${item.onHand <= 0 ? 'text-red-700' : 'text-amber-800'}`}>
                      {qty(item.onHand)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {low.length > 8 ? <p className="border-t border-stone-100 px-4 py-2 text-xs text-stone-500">{low.length - 8} more on the inventory page.</p> : null}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-navy">Open invoices</h2>
            <Link href="/invoices" className="text-sm text-navy hover:underline">
              All invoices
            </Link>
          </div>
          <div className="card overflow-hidden">
            {data.openInvoices.length === 0 ? (
              <p className="px-4 py-8 text-sm text-stone-500">No unpaid invoices.</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {data.openInvoices.map((invoice) => (
                  <li key={invoice.id}>
                    <Link href={`/invoices/${invoice.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-stone-50">
                      <span>
                        <span className="font-medium text-navy">{invoice.invoice_number}</span>
                        <span className="mt-0.5 block text-xs text-stone-500">
                          {invoice.customer_name} · due {formatDate(invoice.due_date)}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block tabular-nums">{money(invoice.total)}</span>
                        <StatusBadge status={invoice.status} overdue={invoice.overdue} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-navy">Open purchase orders</h2>
          <Link href="/purchase-orders" className="text-sm text-navy hover:underline">
            All purchase orders
          </Link>
        </div>
        <div className="card overflow-hidden">
          {data.openPurchaseOrders.length === 0 ? (
            <p className="px-4 py-8 text-sm text-stone-500">No open purchase orders.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {data.openPurchaseOrders.map((po) => (
                <li key={po.id}>
                  <Link href={`/purchase-orders/${po.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-stone-50">
                    <span>
                      <span className="font-medium text-navy">{po.po_number}</span>
                      <span className="mt-0.5 block text-xs text-stone-500">
                        {po.supplier_name} · {po.warehouse_name}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block tabular-nums">{money(Math.max(0, po.total - po.received_value))}</span>
                      <StatusBadge status={po.status} overdue={po.overdue} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {data.recentMovements.length ? (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold text-navy">Latest stock activity</h2>
          <ul className="card divide-y divide-stone-100">
            {data.recentMovements.map((movement) => (
              <li key={movement.id} className="px-4 py-3 text-sm">
                {describeMovement(movement)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

function Stat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-navy">{value}</p>
      <p className="mt-1 text-xs text-stone-500">{detail}</p>
    </div>
  )
}
