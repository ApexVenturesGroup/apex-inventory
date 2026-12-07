import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { LOW_STOCK_DEFAULT } from '@/lib/constants'
import {
  agingBucket,
  daysPastDue,
  lineAmount,
  missingRelation,
  num,
  reorderThreshold,
  roundQty,
  todayISO,
  type AgingKey,
} from '@/lib/format'
import type {
  Customer,
  InventoryRow,
  InvoiceSummary,
  MovementView,
  PoSummary,
  Product,
  StockCell,
  Supplier,
  Warehouse,
} from '@/lib/types'

type Row = Record<string, unknown>

function asRows(data: unknown): Row[] {
  return Array.isArray(data) ? (data as Row[]) : []
}

async function selectAll(
  run: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<{ rows: Row[]; error: string | null }> {
  const rows: Row[] = []
  const page = 1000
  for (let from = 0; from <= 20000; from += page) {
    const { data, error } = await run(from, from + page - 1)
    if (error) return { rows: [], error: error.message }
    const batch = asRows(data)
    rows.push(...batch)
    if (batch.length < page) break
  }
  return { rows, error: null }
}

function mapWarehouse(row: Row): Warehouse {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    code: row.code == null ? null : String(row.code),
    address: row.address == null ? null : String(row.address),
    is_active: row.is_active !== false,
  }
}

function mapProduct(row: Row, supportsReorder: boolean): Product {
  return {
    id: String(row.id),
    sku: String(row.sku ?? ''),
    name: String(row.name ?? ''),
    description: row.description == null ? null : String(row.description),
    cost: num(row.cost),
    price: num(row.price),
    serial_tracked: Boolean(row.serial_tracked),
    is_active: row.is_active !== false,
    reorder_point: supportsReorder
      ? row.reorder_point == null
        ? LOW_STOCK_DEFAULT
        : num(row.reorder_point)
      : null,
    created_at: String(row.created_at ?? ''),
  }
}

function mapCustomer(row: Row): Customer {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    email: row.email == null ? null : String(row.email),
    phone: row.phone == null ? null : String(row.phone),
    billing_address: row.billing_address == null ? null : String(row.billing_address),
    shipping_address: row.shipping_address == null ? null : String(row.shipping_address),
    payment_terms: row.payment_terms == null ? null : String(row.payment_terms),
  }
}

function mapSupplier(row: Row): Supplier {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    email: row.email == null ? null : String(row.email),
    phone: row.phone == null ? null : String(row.phone),
    address: row.address == null ? null : String(row.address),
    payment_terms: row.payment_terms == null ? null : String(row.payment_terms),
  }
}

const PRODUCT_COLUMNS =
  'id, sku, name, description, cost, price, serial_tracked, is_active, created_at, reorder_point'

async function loadProducts(supabase: SupabaseClient): Promise<{
  products: Product[]
  supportsReorder: boolean
  error: string | null
}> {
  const probe = await supabase.from('products').select('reorder_point').limit(1)
  const supportsReorder = !probe.error
  if (probe.error && !/reorder_point/i.test(probe.error.message)) {
    return { products: [], supportsReorder: false, error: probe.error.message }
  }
  const columns = supportsReorder
    ? PRODUCT_COLUMNS
    : 'id, sku, name, description, cost, price, serial_tracked, is_active, created_at'
  const result = await selectAll((from, to) =>
    supabase.from('products').select(columns).order('sku', { ascending: true }).range(from, to),
  )
  if (result.error) return { products: [], supportsReorder, error: result.error }
  return {
    products: result.rows.map((row) => mapProduct(row, supportsReorder)),
    supportsReorder,
    error: null,
  }
}

async function loadWarehouses(supabase: SupabaseClient) {
  const result = await selectAll((from, to) =>
    supabase.from('warehouses').select('id, name, code, address, is_active').order('code', { ascending: true }).range(from, to),
  )
  return { warehouses: result.rows.map(mapWarehouse), error: result.error }
}

async function loadLevels(supabase: SupabaseClient) {
  return selectAll((from, to) =>
    supabase
      .from('inventory_levels')
      .select('id, product_id, warehouse_id, quantity_on_hand')
      .order('id', { ascending: true })
      .range(from, to),
  )
}

async function loadCustomers(supabase: SupabaseClient) {
  const result = await selectAll((from, to) =>
    supabase
      .from('customers')
      .select('id, name, email, phone, billing_address, shipping_address, payment_terms')
      .order('name', { ascending: true })
      .range(from, to),
  )
  return { customers: result.rows.map(mapCustomer), error: result.error }
}

async function loadSuppliers(supabase: SupabaseClient) {
  const result = await selectAll((from, to) =>
    supabase
      .from('suppliers')
      .select('id, name, email, phone, address, payment_terms')
      .order('name', { ascending: true })
      .range(from, to),
  )
  return { suppliers: result.rows.map(mapSupplier), error: result.error }
}

function warehouseLabel(warehouse: Warehouse | undefined): string {
  if (!warehouse) return '—'
  return warehouse.code ? `${warehouse.code} · ${warehouse.name}` : warehouse.name
}

function shortWarehouse(warehouse: Warehouse | undefined): string | null {
  if (!warehouse) return null
  return warehouse.code || warehouse.name
}

async function paymentsAvailable(supabase: SupabaseClient): Promise<boolean> {
  const { error } = await supabase.from('payments').select('id').limit(1)
  if (!error) return true
  return !(missingRelation(error.message, 'payments') || /permission denied/i.test(error.message))
}

export async function getInventoryPage() {
  const supabase = createClient()
  const [productResult, warehouseResult, levelResult, movementResult] = await Promise.all([
    loadProducts(supabase),
    loadWarehouses(supabase),
    loadLevels(supabase),
    supabase
      .from('stock_movements')
      .select('id, product_id, from_warehouse_id, to_warehouse_id, quantity, movement_type, reference_type, reference_id, notes, created_at')
      .order('created_at', { ascending: false })
      .limit(25),
  ])
  const error = productResult.error || warehouseResult.error || levelResult.error || movementResult.error?.message || null
  const products = productResult.products
  const warehouses = warehouseResult.warehouses
  const productById = new Map(products.map((product) => [product.id, product]))
  const warehouseById = new Map(warehouses.map((warehouse) => [warehouse.id, warehouse]))
  const cells = new Map<string, Map<string, StockCell>>()
  for (const row of levelResult.rows) {
    const productId = String(row.product_id)
    const warehouseId = String(row.warehouse_id)
    const bucket = cells.get(productId) ?? new Map<string, StockCell>()
    bucket.set(warehouseId, { quantity: num(row.quantity_on_hand), tracked: true })
    cells.set(productId, bucket)
  }

  const inventory: InventoryRow[] = products.map((product) => {
    const bucket = cells.get(product.id) ?? new Map<string, StockCell>()
    const rowCells: Record<string, StockCell> = {}
    let total = 0
    for (const warehouse of warehouses) {
      const cell = bucket.get(warehouse.id) ?? { quantity: 0, tracked: false }
      rowCells[warehouse.id] = cell
      total = roundQty(total + cell.quantity)
    }
    return { product, cells: rowCells, total, value: lineAmount(total, product.cost) }
  })

  const movements: MovementView[] = asRows(movementResult.data).map((row) => {
    const product = productById.get(String(row.product_id))
    return {
      id: String(row.id),
      created_at: String(row.created_at ?? ''),
      movement_type: String(row.movement_type ?? ''),
      quantity: num(row.quantity),
      notes: row.notes == null ? null : String(row.notes),
      sku: product?.sku ?? '—',
      product_name: product?.name ?? 'Removed product',
      from_code: shortWarehouse(warehouseById.get(String(row.from_warehouse_id ?? ''))),
      to_code: shortWarehouse(warehouseById.get(String(row.to_warehouse_id ?? ''))),
      reference_type: row.reference_type == null ? null : String(row.reference_type),
      reference_id: row.reference_id == null ? null : String(row.reference_id),
    }
  })

  return {
    error,
    warehouses,
    inventory,
    movements,
    supportsReorder: productResult.supportsReorder,
    today: todayISO(),
  }
}

async function invoiceLinesFor(supabase: SupabaseClient, ids: string[]) {
  const rows: Row[] = []
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    const result = await selectAll((from, to) =>
      supabase
        .from('sales_invoice_lines')
        .select('id, invoice_id, product_id, quantity, unit_price, unit_cost')
        .in('invoice_id', chunk)
        .order('id', { ascending: true })
        .range(from, to),
    )
    if (result.error) return { rows: [], error: result.error }
    rows.push(...result.rows)
  }
  return { rows, error: null as string | null }
}

async function poLinesFor(supabase: SupabaseClient, ids: string[]) {
  const rows: Row[] = []
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    const result = await selectAll((from, to) =>
      supabase
        .from('purchase_order_lines')
        .select('id, po_id, product_id, quantity, unit_cost, received_quantity')
        .in('po_id', chunk)
        .order('id', { ascending: true })
        .range(from, to),
    )
    if (result.error) return { rows: [], error: result.error }
    rows.push(...result.rows)
  }
  return { rows, error: null as string | null }
}

function summarizeInvoice(
  row: Row,
  customers: Map<string, Customer>,
  warehouses: Map<string, Warehouse>,
  totals: Map<string, number>,
  today: string,
): InvoiceSummary {
  const id = String(row.id)
  const status = String(row.status ?? 'draft')
  const due = row.due_date == null ? null : String(row.due_date).slice(0, 10)
  return {
    id,
    invoice_number: String(row.invoice_number ?? ''),
    status,
    invoice_date: String(row.invoice_date ?? '').slice(0, 10),
    due_date: due,
    source: String(row.source ?? 'wholesale'),
    customer_name: customers.get(String(row.customer_id ?? ''))?.name ?? '—',
    warehouse_name: warehouseLabel(warehouses.get(String(row.warehouse_id ?? ''))),
    total: totals.get(id) ?? 0,
    overdue: status === 'sent' && daysPastDue(due, today) > 0,
  }
}

function poTotals(lines: Row[]) {
  const total = new Map<string, number>()
  const received = new Map<string, number>()
  for (const line of lines) {
    const id = String(line.po_id)
    const quantity = num(line.quantity)
    const cost = num(line.unit_cost)
    total.set(id, roundQty((total.get(id) ?? 0) + lineAmount(quantity, cost)))
    received.set(id, roundQty((received.get(id) ?? 0) + lineAmount(num(line.received_quantity), cost)))
  }
  return { total, received }
}

function summarizePo(
  row: Row,
  suppliers: Map<string, Supplier>,
  warehouses: Map<string, Warehouse>,
  totals: Map<string, number>,
  received: Map<string, number>,
  today: string,
): PoSummary {
  const id = String(row.id)
  const status = String(row.status ?? 'draft')
  const expected = row.expected_date == null ? null : String(row.expected_date).slice(0, 10)
  const orderDate = String(row.order_date ?? '').slice(0, 10)
  const open = status === 'ordered' || status === 'partial' || status === 'draft'
  return {
    id,
    po_number: String(row.po_number ?? ''),
    status,
    order_date: orderDate,
    expected_date: expected,
    supplier_name: suppliers.get(String(row.supplier_id ?? ''))?.name ?? '—',
    warehouse_name: warehouseLabel(warehouses.get(String(row.warehouse_id ?? ''))),
    total: totals.get(id) ?? 0,
    received_value: received.get(id) ?? 0,
    overdue: open && status !== 'draft' && daysPastDue(expected || orderDate, today) > 0,
  }
}

async function loadInvoiceBundle(supabase: SupabaseClient) {
  const today = todayISO()
  const [customerResult, warehouseResult, openResult, recentResult] = await Promise.all([
    loadCustomers(supabase),
    loadWarehouses(supabase),
    selectAll((from, to) =>
      supabase
        .from('sales_invoices')
        .select('id, invoice_number, customer_id, warehouse_id, status, invoice_date, due_date, source, notes, created_at')
        .eq('status', 'sent')
        .order('due_date', { ascending: true })
        .range(from, to),
    ),
    supabase
      .from('sales_invoices')
      .select('id, invoice_number, customer_id, warehouse_id, status, invoice_date, due_date, source, notes, created_at')
      .neq('status', 'sent')
      .order('invoice_date', { ascending: false })
      .limit(200),
  ])
  const error = customerResult.error || warehouseResult.error || openResult.error || recentResult.error?.message || null
  const rows = [...openResult.rows, ...asRows(recentResult.data)]
  const seen = new Set<string>()
  const unique = rows.filter((row) => {
    const id = String(row.id)
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
  const lineResult = await invoiceLinesFor(supabase, unique.map((row) => String(row.id)))
  const totals = new Map<string, number>()
  for (const line of lineResult.rows) {
    const id = String(line.invoice_id)
    totals.set(id, roundQty((totals.get(id) ?? 0) + lineAmount(num(line.quantity), num(line.unit_price))))
  }
  const customers = new Map(customerResult.customers.map((customer) => [customer.id, customer]))
  const warehouses = new Map(warehouseResult.warehouses.map((warehouse) => [warehouse.id, warehouse]))
  const invoices = unique.map((row) => summarizeInvoice(row, customers, warehouses, totals, today))
  return {
    error: error || lineResult.error,
    invoices,
    customers: customerResult.customers,
    warehouses: warehouseResult.warehouses,
    today,
  }
}

async function loadPoBundle(supabase: SupabaseClient) {
  const today = todayISO()
  const [supplierResult, warehouseResult, poResult] = await Promise.all([
    loadSuppliers(supabase),
    loadWarehouses(supabase),
    selectAll((from, to) =>
      supabase
        .from('purchase_orders')
        .select('id, po_number, supplier_id, warehouse_id, status, order_date, expected_date, notes, created_at')
        .order('order_date', { ascending: false })
        .range(from, to),
    ),
  ])
  const error = supplierResult.error || warehouseResult.error || poResult.error
  const lineResult = await poLinesFor(supabase, poResult.rows.map((row) => String(row.id)))
  const { total, received } = poTotals(lineResult.rows)
  const suppliers = new Map(supplierResult.suppliers.map((supplier) => [supplier.id, supplier]))
  const warehouses = new Map(warehouseResult.warehouses.map((warehouse) => [warehouse.id, warehouse]))
  const purchaseOrders = poResult.rows.map((row) => summarizePo(row, suppliers, warehouses, total, received, today))
  return {
    error: error || lineResult.error,
    purchaseOrders,
    suppliers: supplierResult.suppliers,
    warehouses: warehouseResult.warehouses,
    today,
  }
}

export async function getDashboard() {
  const supabase = createClient()
  const [inventory, invoices, purchaseOrders, movements] = await Promise.all([
    getInventoryPage(),
    loadInvoiceBundle(supabase),
    loadPoBundle(supabase),
    supabase
      .from('stock_movements')
      .select('id, product_id, from_warehouse_id, to_warehouse_id, quantity, movement_type, notes, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
  ])

  const error = inventory.error || invoices.error || purchaseOrders.error || movements.error?.message || null
  const openInvoices = invoices.invoices.filter((invoice) => invoice.status === 'sent')
  const overdueInvoices = openInvoices.filter((invoice) => invoice.overdue)
  const openPurchaseOrders = purchaseOrders.purchaseOrders.filter((po) => po.status === 'ordered' || po.status === 'partial')

  const warehouseValues = inventory.warehouses.map((warehouse) => {
    let value = 0
    let units = 0
    for (const row of inventory.inventory) {
      const cell = row.cells[warehouse.id]
      if (!cell) continue
      units = roundQty(units + cell.quantity)
      value = roundQty(value + lineAmount(cell.quantity, row.product.cost))
    }
    return { warehouse, value, units }
  })

  const lowStock = inventory.inventory.flatMap((row) => {
    if (!row.product.is_active) return []
    const threshold = reorderThreshold(row.product.reorder_point)
    return inventory.warehouses.flatMap((warehouse) => {
      const cell = row.cells[warehouse.id]
      if (!cell?.tracked || cell.quantity > threshold) return []
      return [{ product: row.product, warehouse, onHand: cell.quantity, threshold }]
    })
  })

  const productById = new Map(inventory.inventory.map((row) => [row.product.id, row.product]))
  const warehouseById = new Map(inventory.warehouses.map((warehouse) => [warehouse.id, warehouse]))
  const recentMovements: MovementView[] = asRows(movements.data).map((row) => {
    const product = productById.get(String(row.product_id))
    return {
      id: String(row.id),
      created_at: String(row.created_at ?? ''),
      movement_type: String(row.movement_type ?? ''),
      quantity: num(row.quantity),
      notes: row.notes == null ? null : String(row.notes),
      sku: product?.sku ?? '—',
      product_name: product?.name ?? 'Removed product',
      from_code: shortWarehouse(warehouseById.get(String(row.from_warehouse_id ?? ''))),
      to_code: shortWarehouse(warehouseById.get(String(row.to_warehouse_id ?? ''))),
      reference_type: null,
      reference_id: null,
    }
  })

  return {
    error,
    today: invoices.today || todayISO(),
    stockValue: roundQty(inventory.inventory.reduce((sum, row) => sum + row.value, 0)),
    warehouseValues,
    lowStock,
    openAr: roundQty(openInvoices.reduce((sum, invoice) => sum + invoice.total, 0)),
    overdueAr: roundQty(overdueInvoices.reduce((sum, invoice) => sum + invoice.total, 0)),
    openPoValue: roundQty(
      openPurchaseOrders.reduce((sum, po) => sum + Math.max(0, roundQty(po.total - po.received_value)), 0),
    ),
    openInvoices: [...openInvoices].sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')).slice(0, 8),
    openPurchaseOrders: openPurchaseOrders.slice(0, 8),
    recentMovements,
    supportsReorder: inventory.supportsReorder,
  }
}

export async function getInvoiceList() {
  const supabase = createClient()
  const bundle = await loadInvoiceBundle(supabase)
  return bundle
}

export async function getPurchaseOrderList() {
  const supabase = createClient()
  return loadPoBundle(supabase)
}

export type InvoiceLineView = {
  id: string
  sku: string
  name: string
  quantity: number
  unit_price: number
  unit_cost: number | null
  amount: number
}

export type PaymentView = { id: string; amount: number; payment_date: string; method: string | null }

export async function getInvoice(id: string) {
  const supabase = createClient()
  const { data, error } = await supabase.from('sales_invoices').select('*').eq('id', id).maybeSingle()
  if (error) return { error: error.message, invoice: null }
  if (!data) return { error: null, invoice: null }
  const row = data as Row
  const [lineResult, productResult, customerResult, warehouseResult, payResult] = await Promise.all([
    supabase.from('sales_invoice_lines').select('*').eq('invoice_id', id).order('id'),
    loadProducts(supabase),
    row.customer_id
      ? supabase.from('customers').select('*').eq('id', String(row.customer_id)).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    row.warehouse_id
      ? supabase.from('warehouses').select('*').eq('id', String(row.warehouse_id)).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from('payments').select('id, amount, payment_date, method').eq('invoice_id', id).order('payment_date'),
  ])
  const failure = lineResult.error?.message || productResult.error || customerResult.error?.message || warehouseResult.error?.message
  if (failure) return { error: failure, invoice: null }
  const products = new Map(productResult.products.map((product) => [product.id, product]))
  const lines: InvoiceLineView[] = asRows(lineResult.data).map((line) => {
    const product = products.get(String(line.product_id))
    const quantity = num(line.quantity)
    const unitPrice = num(line.unit_price)
    return {
      id: String(line.id),
      sku: product?.sku ?? '—',
      name: product?.name ?? 'Removed product',
      quantity,
      unit_price: unitPrice,
      unit_cost: line.unit_cost == null ? null : num(line.unit_cost),
      amount: lineAmount(quantity, unitPrice),
    }
  })
  const today = todayISO()
  const due = row.due_date == null ? null : String(row.due_date).slice(0, 10)
  const status = String(row.status ?? 'draft')
  let payments: PaymentView[] | null = null
  if (!payResult.error) {
    payments = asRows(payResult.data).map((payment) => ({
      id: String(payment.id),
      amount: num(payment.amount),
      payment_date: String(payment.payment_date ?? '').slice(0, 10),
      method: payment.method == null ? null : String(payment.method),
    }))
  } else if (!(missingRelation(payResult.error.message, 'payments') || /permission denied/i.test(payResult.error.message))) {
    return { error: payResult.error.message, invoice: null }
  }

  return {
    error: null,
    invoice: {
      id: String(row.id),
      invoice_number: String(row.invoice_number ?? ''),
      status,
      invoice_date: String(row.invoice_date ?? '').slice(0, 10),
      due_date: due,
      source: String(row.source ?? 'wholesale'),
      notes: row.notes == null ? null : String(row.notes),
      customer: customerResult.data ? mapCustomer(customerResult.data as Row) : null,
      warehouse: warehouseResult.data ? mapWarehouse(warehouseResult.data as Row) : null,
      lines,
      total: roundQty(lines.reduce((sum, line) => sum + line.amount, 0)),
      overdue: status === 'sent' && daysPastDue(due, today) > 0,
      payments,
    },
  }
}

export type PoLineView = {
  id: string
  sku: string
  name: string
  quantity: number
  received_quantity: number
  unit_cost: number
  amount: number
}

export async function getPurchaseOrder(id: string) {
  const supabase = createClient()
  const { data, error } = await supabase.from('purchase_orders').select('*').eq('id', id).maybeSingle()
  if (error) return { error: error.message, purchaseOrder: null }
  if (!data) return { error: null, purchaseOrder: null }
  const row = data as Row
  const [lineResult, productResult, supplierResult, warehouseResult, payResult] = await Promise.all([
    supabase.from('purchase_order_lines').select('*').eq('po_id', id).order('id'),
    loadProducts(supabase),
    row.supplier_id
      ? supabase.from('suppliers').select('*').eq('id', String(row.supplier_id)).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    row.warehouse_id
      ? supabase.from('warehouses').select('*').eq('id', String(row.warehouse_id)).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from('payments').select('id, amount, payment_date, method').eq('po_id', id).order('payment_date'),
  ])
  const failure = lineResult.error?.message || productResult.error || supplierResult.error?.message || warehouseResult.error?.message
  if (failure) return { error: failure, purchaseOrder: null }
  const products = new Map(productResult.products.map((product) => [product.id, product]))
  const lines: PoLineView[] = asRows(lineResult.data).map((line) => {
    const product = products.get(String(line.product_id))
    const quantity = num(line.quantity)
    const unitCost = num(line.unit_cost)
    return {
      id: String(line.id),
      sku: product?.sku ?? '—',
      name: product?.name ?? 'Removed product',
      quantity,
      received_quantity: num(line.received_quantity),
      unit_cost: unitCost,
      amount: lineAmount(quantity, unitCost),
    }
  })
  let payments: PaymentView[] | null = null
  if (!payResult.error) {
    payments = asRows(payResult.data).map((payment) => ({
      id: String(payment.id),
      amount: num(payment.amount),
      payment_date: String(payment.payment_date ?? '').slice(0, 10),
      method: payment.method == null ? null : String(payment.method),
    }))
  }
  const total = roundQty(lines.reduce((sum, line) => sum + line.amount, 0))
  const receivedValue = roundQty(lines.reduce((sum, line) => sum + lineAmount(line.received_quantity, line.unit_cost), 0))
  return {
    error: null,
    paymentsAvailable: payments !== null || !payResult.error,
    purchaseOrder: {
      id: String(row.id),
      po_number: String(row.po_number ?? ''),
      status: String(row.status ?? 'draft'),
      order_date: String(row.order_date ?? '').slice(0, 10),
      expected_date: row.expected_date == null ? null : String(row.expected_date).slice(0, 10),
      notes: row.notes == null ? null : String(row.notes),
      supplier: supplierResult.data ? mapSupplier(supplierResult.data as Row) : null,
      warehouse: warehouseResult.data ? mapWarehouse(warehouseResult.data as Row) : null,
      lines,
      total,
      receivedValue,
      payments,
    },
  }
}

export async function getDocumentFormData(mode: 'invoice' | 'po') {
  const supabase = createClient()
  const [productResult, warehouseResult, partyResult] = await Promise.all([
    loadProducts(supabase),
    loadWarehouses(supabase),
    mode === 'invoice' ? loadCustomers(supabase) : loadSuppliers(supabase),
  ])
  const error =
    productResult.error ||
    warehouseResult.error ||
    ('customers' in partyResult ? partyResult.error : partyResult.error)
  return {
    error,
    products: productResult.products.filter((product) => product.is_active),
    warehouses: warehouseResult.warehouses.filter((warehouse) => warehouse.is_active),
    customers: 'customers' in partyResult ? partyResult.customers : [],
    suppliers: 'suppliers' in partyResult ? partyResult.suppliers : [],
  }
}

export async function getCustomers() {
  const supabase = createClient()
  return loadCustomers(supabase)
}

export async function getSuppliers() {
  const supabase = createClient()
  return loadSuppliers(supabase)
}

export type AgingRow = {
  id: string
  href: string
  number: string
  party: string
  date: string | null
  days: number
  bucket: AgingKey
  amount: number
}

export async function getArAp() {
  const supabase = createClient()
  const [invoices, purchaseOrders, canPay] = await Promise.all([
    loadInvoiceBundle(supabase),
    loadPoBundle(supabase),
    paymentsAvailable(supabase),
  ])
  const error = invoices.error || purchaseOrders.error
  const today = invoices.today
  const ar: AgingRow[] = invoices.invoices
    .filter((invoice) => invoice.status === 'sent')
    .map((invoice) => {
      const days = daysPastDue(invoice.due_date, today)
      return {
        id: invoice.id,
        href: `/invoices/${invoice.id}`,
        number: invoice.invoice_number,
        party: invoice.customer_name,
        date: invoice.due_date,
        days,
        bucket: agingBucket(days),
        amount: invoice.total,
      }
    })

  const incoming: AgingRow[] = purchaseOrders.purchaseOrders
    .filter((po) => po.status === 'ordered' || po.status === 'partial')
    .map((po) => {
      const basis = po.expected_date || po.order_date
      const days = daysPastDue(basis, today)
      return {
        id: po.id,
        href: `/purchase-orders/${po.id}`,
        number: po.po_number,
        party: po.supplier_name,
        date: basis,
        days,
        bucket: agingBucket(days),
        amount: Math.max(0, roundQty(po.total - po.received_value)),
      }
    })

  let bills: AgingRow[] = []
  if (canPay) {
    const { data, error: payError } = await supabase.from('payments').select('po_id, amount').eq('direction', 'out')
    if (payError) {
      return { error: payError.message, today, ar, incoming, bills, canPay: false }
    }
    const paid = new Map<string, number>()
    for (const row of asRows(data)) {
      if (!row.po_id) continue
      const id = String(row.po_id)
      paid.set(id, roundQty((paid.get(id) ?? 0) + num(row.amount)))
    }
    bills = purchaseOrders.purchaseOrders
      .filter((po) => po.status === 'received' || po.status === 'partial')
      .map((po) => {
        const owed = po.status === 'partial' ? po.received_value : po.total
        const open = roundQty(owed - (paid.get(po.id) ?? 0))
        const basis = po.order_date
        const days = daysPastDue(basis, today)
        return {
          id: po.id,
          href: `/purchase-orders/${po.id}`,
          number: po.po_number,
          party: po.supplier_name,
          date: basis,
          days,
          bucket: agingBucket(days),
          amount: open,
        }
      })
      .filter((row) => row.amount > 0.009)
  }

  return { error, today, ar, incoming, bills, canPay }
}
