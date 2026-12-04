import { notFound } from 'next/navigation'
import { DatabaseError } from '@/components/feedback'
import { InvoiceSheet } from '@/components/invoice-sheet'
import { PrintButton } from '@/components/print-button'
import { getInvoice } from '@/lib/queries'

export const metadata = { title: 'Print invoice' }

export default async function PrintInvoicePage({ params }: { params: { id: string } }) {
  const data = await getInvoice(params.id)
  if (data.error) return <DatabaseError message={data.error} />
  if (!data.invoice) notFound()
  return (
    <div>
      <div className="no-print mx-auto mb-4 flex max-w-3xl justify-end">
        <PrintButton />
      </div>
      <InvoiceSheet invoice={data.invoice} showBack />
    </div>
  )
}
