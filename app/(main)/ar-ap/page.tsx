import Link from 'next/link'
import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { AGING_LABEL, AGING_ORDER, formatDate, money, type AgingKey } from '@/lib/format'
import { getArAp, type AgingRow } from '@/lib/queries'

export const metadata = { title: 'AR / AP' }

export default async function ArApPage() {
  const data = await getArAp()
  if (data.error) return <DatabaseError message={data.error} />

  return (
    <div>
      <PageHeader
        title="AR / AP"
        description="Unpaid customer invoices, purchase orders still coming in, and supplier bills that have not been paid."
      />
      <AgingSection title="Accounts receivable" hint="Unpaid invoices, aged by due date." rows={data.ar} empty="No unpaid invoices." />
      <AgingSection
        title="Incoming purchase orders"
        hint="Ordered or partly received. Aged by the expected date, or the order date if none was set."
        rows={data.incoming}
        empty="No open purchase orders."
      />
      {data.canPay ? (
        <AgingSection
          title="Bills to pay"
          hint="Received goods that do not have a matching supplier payment yet. Aged from the order date."
          rows={data.bills}
          empty="No unpaid bills."
        />
      ) : (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-navy">Bills to pay</h2>
          <p className="card mt-3 px-4 py-5 text-sm text-stone-600">
            Supplier payments are recorded after you run the second SQL file, 002_payments_and_accounts.sql. Until then,
            use the incoming list above for purchase orders that still need to be received.
          </p>
        </section>
      )}
    </div>
  )
}

function AgingSection({ title, hint, rows, empty }: { title: string; hint: string; rows: AgingRow[]; empty: string }) {
  const buckets = AGING_ORDER.map((key) => ({
    key,
    total: rows.filter((row) => row.bucket === key).reduce((sum, row) => sum + row.amount, 0),
  }))
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-navy">{title}</h2>
      <p className="mt-1 text-sm text-stone-500">{hint}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-5">
        {buckets.map((bucket) => (
          <div key={bucket.key} className="card px-3 py-3">
            <p className="text-xs text-stone-500">{AGING_LABEL[bucket.key as AgingKey]}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-navy">{money(bucket.total)}</p>
          </div>
        ))}
      </div>
      <div className="card mt-3 overflow-x-auto">
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-sm text-stone-500">{empty}</p>
        ) : (
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Number</th>
                <th className="px-3 py-3 font-medium">Name</th>
                <th className="px-3 py-3 font-medium">Date</th>
                <th className="px-3 py-3 font-medium">Bucket</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${title}-${row.id}`} className="border-b border-stone-100 last:border-0">
                  <td className="px-4 py-3 font-medium">
                    <Link href={row.href} className="text-navy hover:underline">
                      {row.number}
                    </Link>
                  </td>
                  <td className="px-3 py-3">{row.party}</td>
                  <td className="px-3 py-3">{formatDate(row.date)}</td>
                  <td className="px-3 py-3">{AGING_LABEL[row.bucket]}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{money(row.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}
