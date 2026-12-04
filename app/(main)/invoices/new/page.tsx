import { DocumentForm } from '@/components/document-form'
import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { getDocumentFormData } from '@/lib/queries'

export const metadata = { title: 'New invoice' }

export default async function NewInvoicePage() {
  const data = await getDocumentFormData('invoice')
  if (data.error) return <DatabaseError message={data.error} />
  return (
    <div>
      <PageHeader
        title="New invoice"
        description="Type a customer and a SKU. Enter moves through the line. Ctrl+Enter saves and takes the stock."
      />
      <DocumentForm mode="invoice" parties={data.customers} warehouses={data.warehouses} products={data.products} />
    </div>
  )
}
