import Link from 'next/link'
import { PurchaseOrderList } from '@/components/document-lists'
import { DatabaseError } from '@/components/feedback'
import { PageHeader } from '@/components/page-header'
import { getPurchaseOrderList } from '@/lib/queries'

export const metadata = { title: 'Purchase orders' }

export default async function PurchaseOrdersPage() {
  const data = await getPurchaseOrderList()
  if (data.error) return <DatabaseError message={data.error} />
  return (
    <div>
      <PageHeader title="Purchase orders" description="Saving a purchase order does not add stock. Receive it when the goods arrive.">
        <Link href="/purchase-orders/new" className="btn btn-primary">
          New purchase order
        </Link>
      </PageHeader>
      <PurchaseOrderList purchaseOrders={data.purchaseOrders} />
    </div>
  )
}
