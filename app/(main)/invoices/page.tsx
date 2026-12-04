import Link from 'next/link'
import { InvoiceList } from '@/components/document-lists'
import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { getInvoiceList } from '@/lib/queries'

export const metadata = { title: 'Invoices' }

export default async function InvoicesPage() {
  const data = await getInvoiceList()
  if (data.error) return <DatabaseError message={data.error} />
  return (
    <div>
      <PageHeader title="Invoices" description="Open invoices are confirmed and unpaid. Saving an invoice removes stock.">
        <Link href="/invoices/new" className="btn btn-primary">
          New invoice
        </Link>
      </PageHeader>
      <InvoiceList invoices={data.invoices} />
    </div>
  )
}
