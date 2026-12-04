import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { PartyManager } from '@/components/party-manager'
import { getCustomers } from '@/lib/queries'

export const metadata = { title: 'Customers' }

export default async function CustomersPage() {
  const data = await getCustomers()
  if (data.error) return <DatabaseError message={data.error} />
  return (
    <div>
      <PageHeader title="Customers" description="Add a customer here, or type a new name while you write an invoice." />
      <PartyManager mode="customer" records={data.customers} />
    </div>
  )
}
