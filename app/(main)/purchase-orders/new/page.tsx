import { DocumentForm } from '@/components/document-form'
import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { getDocumentFormData } from '@/lib/queries'

export const metadata = { title: 'New purchase order' }

export default async function NewPurchaseOrderPage() {
  const data = await getDocumentFormData('po')
  if (data.error) return <DatabaseError message={data.error} />
  return (
    <div>
      <PageHeader title="New purchase order" description="Pick a supplier, type a SKU, and save. Stock updates when you receive it." />
      <DocumentForm mode="po" parties={data.suppliers} warehouses={data.warehouses} products={data.products} />
    </div>
  )
}
