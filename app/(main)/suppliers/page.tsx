import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { PartyManager } from '@/components/party-manager'
import { getSuppliers } from '@/lib/queries'

export const metadata = { title: 'Suppliers' }

export default async function SuppliersPage() {
  const data = await getSuppliers()
  if (data.error) return <DatabaseError message={data.error} />
  return (
    <div>
      <PageHeader title="Suppliers" description="Add a supplier here, or type a new name while you write a purchase order." />
      <PartyManager mode="supplier" records={data.suppliers} />
    </div>
  )
}
