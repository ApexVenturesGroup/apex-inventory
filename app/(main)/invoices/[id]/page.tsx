import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Banner, DatabaseError } from '@/components/feedback'
import { InvoiceSheet } from '@/components/invoice-sheet'
import { PageHeader } from '@/components/page-header'
import { InvoiceActions } from '@/components/record-actions'
import { StatusBadge } from '@/components/status-badge'
import { formatDate, money } from '@/lib/format'
import { getInvoice } from '@/lib/queries'

export const metadata = { title: 'Invoice' }

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { error?: string }
}) {
  const data = await getInvoice(params.id)
  if (data.error) return <DatabaseError message={data.error} />
  if (!data.invoice) notFound()
  const invoice = data.invoice

  return (
    <div>
      <Link href="/invoices" className="text-sm text-stone-500 hover:text-navy">
        ← Invoices
      </Link>
      <div className="mt-3">
        <PageHeader title={invoice.invoice_number} description={`${invoice.customer?.name ?? 'No customer'} · ${formatDate(invoice.invoice_date)}`}>
          <StatusBadge status={invoice.status} overdue={invoice.overdue} />
        </PageHeader>
      </div>
      <Banner error={searchParams.error} />
      <InvoiceActions id={invoice.id} status={invoice.status} />
      <InvoiceSheet invoice={invoice} />
      {invoice.payments && invoice.payments.length > 0 ? (
        <section className="mx-auto mt-4 max-w-3xl">
          <h2 className="mb-2 text-sm font-semibold text-navy">Payments</h2>
          <ul className="card divide-y divide-stone-100">
            {invoice.payments.map((payment) => (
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
