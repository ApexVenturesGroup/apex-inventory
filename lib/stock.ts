import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { friendlyError, num, roundQty } from '@/lib/format'

type Movement = {
  productId: string
  quantity: number
  movementType: string
  fromWarehouseId: string | null
  toWarehouseId: string | null
  referenceType: string | null
  referenceId: string | null
  notes: string | null
}

export async function changeOnHand(
  supabase: SupabaseClient,
  productId: string,
  warehouseId: string,
  delta: number,
): Promise<string | null> {
  const change = roundQty(delta)
  if (change === 0) return null

  const { data: existing, error: readError } = await supabase
    .from('inventory_levels')
    .select('id, quantity_on_hand')
    .eq('product_id', productId)
    .eq('warehouse_id', warehouseId)
    .maybeSingle()

  if (readError) return friendlyError(readError.message)

  if (!existing) {
    const { error } = await supabase.from('inventory_levels').insert({
      product_id: productId,
      warehouse_id: warehouseId,
      quantity_on_hand: change,
      quantity_reserved: 0,
    })
    if (!error) return null
    if (!/duplicate|unique/i.test(error.message)) return friendlyError(error.message)

    const { data: again, error: againError } = await supabase
      .from('inventory_levels')
      .select('id, quantity_on_hand')
      .eq('product_id', productId)
      .eq('warehouse_id', warehouseId)
      .maybeSingle()
    if (againError || !again) return friendlyError(againError?.message ?? error.message)
    const { error: updateError } = await supabase
      .from('inventory_levels')
      .update({ quantity_on_hand: roundQty(num(again.quantity_on_hand) + change) })
      .eq('id', again.id)
    return updateError ? friendlyError(updateError.message) : null
  }

  const { error } = await supabase
    .from('inventory_levels')
    .update({ quantity_on_hand: roundQty(num(existing.quantity_on_hand) + change) })
    .eq('id', existing.id)
  return error ? friendlyError(error.message) : null
}

async function insertMovement(supabase: SupabaseClient, movement: Movement): Promise<string | null> {
  const { error } = await supabase.from('stock_movements').insert({
    product_id: movement.productId,
    from_warehouse_id: movement.fromWarehouseId,
    to_warehouse_id: movement.toWarehouseId,
    quantity: roundQty(movement.quantity),
    movement_type: movement.movementType,
    reference_type: movement.referenceType,
    reference_id: movement.referenceId,
    notes: movement.notes,
  })
  return error ? friendlyError(error.message) : null
}

export async function adjustInventory(
  supabase: SupabaseClient,
  input: { productId: string; warehouseId: string; delta: number; notes: string | null },
): Promise<string | null> {
  const delta = roundQty(input.delta)
  if (delta === 0) return 'Enter a quantity other than zero.'
  const levelError = await changeOnHand(supabase, input.productId, input.warehouseId, delta)
  if (levelError) return levelError
  return insertMovement(supabase, {
    productId: input.productId,
    quantity: Math.abs(delta),
    movementType: 'adjustment',
    fromWarehouseId: delta < 0 ? input.warehouseId : null,
    toWarehouseId: delta > 0 ? input.warehouseId : null,
    referenceType: 'adjustment',
    referenceId: null,
    notes: input.notes,
  })
}

export async function transferInventory(
  supabase: SupabaseClient,
  input: {
    productId: string
    fromWarehouseId: string
    toWarehouseId: string
    quantity: number
    notes: string | null
  },
): Promise<string | null> {
  const quantity = roundQty(input.quantity)
  if (quantity <= 0) return 'Enter a quantity greater than zero.'
  if (input.fromWarehouseId === input.toWarehouseId) return 'Pick two different warehouses.'

  const outError = await changeOnHand(supabase, input.productId, input.fromWarehouseId, -quantity)
  if (outError) return outError
  const inError = await changeOnHand(supabase, input.productId, input.toWarehouseId, quantity)
  if (inError) return inError
  return insertMovement(supabase, {
    productId: input.productId,
    quantity,
    movementType: 'transfer',
    fromWarehouseId: input.fromWarehouseId,
    toWarehouseId: input.toWarehouseId,
    referenceType: 'transfer',
    referenceId: null,
    notes: input.notes,
  })
}

async function movementTotals(
  supabase: SupabaseClient,
  referenceType: string,
  referenceId: string,
  types: string[],
): Promise<{ totals: Map<string, Map<string, number>>; error: string | null }> {
  const totals = new Map<string, Map<string, number>>()
  const { data, error } = await supabase
    .from('stock_movements')
    .select('product_id, quantity, movement_type')
    .eq('reference_type', referenceType)
    .eq('reference_id', referenceId)
    .in('movement_type', types)

  if (error) return { totals, error: friendlyError(error.message) }
  for (const row of data ?? []) {
    const type = String(row.movement_type)
    const productId = String(row.product_id)
    const bucket = totals.get(type) ?? new Map<string, number>()
    bucket.set(productId, roundQty((bucket.get(productId) ?? 0) + num(row.quantity)))
    totals.set(type, bucket)
  }
  return { totals, error: null }
}

export async function confirmSalesInvoice(supabase: SupabaseClient, invoiceId: string): Promise<string | null> {
  const { data: invoice, error } = await supabase.from('sales_invoices').select('*').eq('id', invoiceId).maybeSingle()
  if (error) return friendlyError(error.message)
  if (!invoice) return 'Invoice not found.'
  if (invoice.status === 'void') return 'This invoice was voided.'
  if (invoice.status === 'paid') return 'This invoice is already paid.'
  if (invoice.status === 'sent') return null
  if (!invoice.warehouse_id) return 'Choose a warehouse before confirming.'

  const { data: lines, error: lineError } = await supabase
    .from('sales_invoice_lines')
    .select('product_id, quantity')
    .eq('invoice_id', invoiceId)
  if (lineError) return friendlyError(lineError.message)
  if (!lines?.length) return 'Add at least one product line first.'

  const needed = new Map<string, number>()
  for (const line of lines) {
    const productId = String(line.product_id)
    needed.set(productId, roundQty((needed.get(productId) ?? 0) + num(line.quantity)))
  }

  const { totals, error: moveError } = await movementTotals(supabase, 'invoice', invoiceId, ['sale'])
  if (moveError) return moveError
  const sold = totals.get('sale') ?? new Map<string, number>()

  for (const [productId, quantity] of needed) {
    const remaining = roundQty(quantity - (sold.get(productId) ?? 0))
    if (remaining <= 0) continue
    const levelError = await changeOnHand(supabase, productId, String(invoice.warehouse_id), -remaining)
    if (levelError) return levelError
    const logged = await insertMovement(supabase, {
      productId,
      quantity: remaining,
      movementType: 'sale',
      fromWarehouseId: String(invoice.warehouse_id),
      toWarehouseId: null,
      referenceType: 'invoice',
      referenceId: invoiceId,
      notes: null,
    })
    if (logged) return logged
  }

  const { error: updateError } = await supabase.from('sales_invoices').update({ status: 'sent' }).eq('id', invoiceId)
  return updateError ? friendlyError(updateError.message) : null
}

export async function restoreInvoiceStock(supabase: SupabaseClient, invoiceId: string): Promise<string | null> {
  const { data: invoice, error } = await supabase
    .from('sales_invoices')
    .select('id, warehouse_id')
    .eq('id', invoiceId)
    .maybeSingle()
  if (error) return friendlyError(error.message)
  if (!invoice?.warehouse_id) return 'Invoice not found.'

  const { totals, error: moveError } = await movementTotals(supabase, 'invoice', invoiceId, ['sale', 'sale_return'])
  if (moveError) return moveError
  const sold = totals.get('sale') ?? new Map<string, number>()
  const returned = totals.get('sale_return') ?? new Map<string, number>()

  for (const [productId, quantity] of sold) {
    const net = roundQty(quantity - (returned.get(productId) ?? 0))
    if (net <= 0) continue
    const levelError = await changeOnHand(supabase, productId, String(invoice.warehouse_id), net)
    if (levelError) return levelError
    const logged = await insertMovement(supabase, {
      productId,
      quantity: net,
      movementType: 'sale_return',
      fromWarehouseId: null,
      toWarehouseId: String(invoice.warehouse_id),
      referenceType: 'invoice',
      referenceId: invoiceId,
      notes: 'Voided invoice',
    })
    if (logged) return logged
  }
  return null
}

export async function voidSalesInvoice(supabase: SupabaseClient, invoiceId: string): Promise<string | null> {
  const { data: invoice, error } = await supabase.from('sales_invoices').select('status').eq('id', invoiceId).maybeSingle()
  if (error) return friendlyError(error.message)
  if (!invoice) return 'Invoice not found.'
  if (invoice.status === 'paid') return 'This invoice is paid. Undo the payment before voiding it.'
  if (invoice.status === 'void') return 'This invoice is already void.'
  if (invoice.status === 'draft') return 'Delete the draft instead of voiding it.'
  if (invoice.status !== 'sent') return 'This invoice cannot be voided.'

  const restored = await restoreInvoiceStock(supabase, invoiceId)
  if (restored) return restored
  const { error: updateError } = await supabase.from('sales_invoices').update({ status: 'void' }).eq('id', invoiceId)
  return updateError ? friendlyError(updateError.message) : null
}

export async function receivePurchaseOrder(supabase: SupabaseClient, poId: string): Promise<string | null> {
  const { data: po, error } = await supabase.from('purchase_orders').select('*').eq('id', poId).maybeSingle()
  if (error) return friendlyError(error.message)
  if (!po) return 'Purchase order not found.'
  if (po.status === 'cancelled') return 'This purchase order was cancelled.'
  if (po.status === 'received') return 'This purchase order is already fully received.'
  if (!po.warehouse_id) return 'This purchase order has no warehouse.'

  const { data: lines, error: lineError } = await supabase
    .from('purchase_order_lines')
    .select('id, product_id, quantity, received_quantity')
    .eq('po_id', poId)
  if (lineError) return friendlyError(lineError.message)
  if (!lines?.length) return 'This purchase order has no lines.'

  const needed = new Map<string, number>()
  for (const line of lines) {
    const productId = String(line.product_id)
    needed.set(productId, roundQty((needed.get(productId) ?? 0) + num(line.quantity)))
  }

  const { totals, error: moveError } = await movementTotals(supabase, 'po', poId, ['purchase'])
  if (moveError) return moveError
  const received = new Map(totals.get('purchase') ?? new Map<string, number>())

  for (const [productId, quantity] of needed) {
    const remaining = roundQty(quantity - (received.get(productId) ?? 0))
    if (remaining <= 0) continue
    const levelError = await changeOnHand(supabase, productId, String(po.warehouse_id), remaining)
    if (levelError) return levelError
    const logged = await insertMovement(supabase, {
      productId,
      quantity: remaining,
      movementType: 'purchase',
      fromWarehouseId: null,
      toWarehouseId: String(po.warehouse_id),
      referenceType: 'po',
      referenceId: poId,
      notes: null,
    })
    if (logged) return logged
    received.set(productId, roundQty((received.get(productId) ?? 0) + remaining))
  }

  const pools = new Map(received)
  const ordered = [...lines].sort((a, b) => String(a.id).localeCompare(String(b.id)))
  let fully = true
  for (const line of ordered) {
    const productId = String(line.product_id)
    const pool = pools.get(productId) ?? 0
    const recv = roundQty(Math.min(num(line.quantity), pool))
    pools.set(productId, roundQty(pool - recv))
    if (recv + 0.001 < num(line.quantity)) fully = false
    if (roundQty(num(line.received_quantity)) !== recv) {
      const { error: updateLineError } = await supabase
        .from('purchase_order_lines')
        .update({ received_quantity: recv })
        .eq('id', line.id)
      if (updateLineError) return friendlyError(updateLineError.message)
    }
  }

  const { error: updateError } = await supabase
    .from('purchase_orders')
    .update({ status: fully ? 'received' : 'partial' })
    .eq('id', poId)
  return updateError ? friendlyError(updateError.message) : null
}
