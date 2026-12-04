export type Warehouse = {
  id: string
  name: string
  code: string | null
  address: string | null
  is_active: boolean
}

export type StockCell = { quantity: number; tracked: boolean }

export type InventoryRow = {
  product: Product
  cells: Record<string, StockCell>
  total: number
  value: number
}

export type Product = {
  id: string
  sku: string
  name: string
  description: string | null
  cost: number
  price: number
  serial_tracked: boolean
  is_active: boolean
  reorder_point: number | null
  created_at: string
}

export type Customer = {
  id: string
  name: string
  email: string | null
  phone: string | null
  billing_address: string | null
  shipping_address: string | null
  payment_terms: string | null
}

export type Supplier = {
  id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  payment_terms: string | null
}

export type InvoiceSummary = {
  id: string
  invoice_number: string
  status: string
  invoice_date: string
  due_date: string | null
  source: string
  customer_name: string
  warehouse_name: string
  total: number
  overdue: boolean
}

export type PoSummary = {
  id: string
  po_number: string
  status: string
  order_date: string
  expected_date: string | null
  supplier_name: string
  warehouse_name: string
  total: number
  received_value: number
  overdue: boolean
}

export type MovementView = {
  id: string
  created_at: string
  movement_type: string
  quantity: number
  notes: string | null
  sku: string
  product_name: string
  from_code: string | null
  to_code: string | null
  reference_type: string | null
  reference_id: string | null
}

export type ActionResult = {
  error?: string
  id?: string
}

export type LineInput = {
  productId: string
  quantity: number
  unitAmount: number
}

export type DocumentInput = {
  partyId: string
  warehouseId: string
  docDate: string
  secondaryDate: string
  source: string
  notes: string
  confirm: boolean
  lines: LineInput[]
}
