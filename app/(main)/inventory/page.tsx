import { InventoryBrowser } from '@/components/inventory-browser'
import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { getInventoryPage } from '@/lib/queries'

export const metadata = { title: 'Inventory' }

export default async function InventoryPage() {
  const data = await getInventoryPage()
  if (data.error) return <DatabaseError message={data.error} />
  return (
    <div>
      <PageHeader title="Inventory" description="On-hand quantity in each warehouse. Search, then adjust or transfer." />
      <InventoryBrowser
        warehouses={data.warehouses}
        inventory={data.inventory}
        movements={data.movements}
        supportsReorder={data.supportsReorder}
      />
    </div>
  )
}
