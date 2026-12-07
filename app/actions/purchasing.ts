'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { cleanDocument, nextNumber } from '@/lib/documents'
import { friendlyError, lineAmount, missingRelation, num, roundQty, todayISO } from '@/lib/format'
import { receivePurchaseOrder } from '@/lib/stock'
import type { ActionResult, DocumentInput } from '@/lib/types'

async function session() {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  return { supabase, user: data.user }
}

function refresh() {
  revalidatePath('/', 'layout')
}

export async function createPurchaseOrder(input: DocumentInput): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const cleaned = cleanDocument(input, 'po')
  if ('error' in cleaned) return { error: cleaned.error }

  let inserted: { id: string } | null = null
  let lastError = 'Could not save the purchase order.'
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const number = await nextNumber(supabase, 'purchase_orders', 'po_number', 'PO')
    if ('error' in number) return { error: number.error }
    const { data, error } = await supabase
      .from('purchase_orders')
      .insert({
        po_number: number.number,
        supplier_id: input.partyId,
        warehouse_id: input.warehouseId,
        status: input.confirm ? 'ordered' : 'draft',
        order_date: cleaned.docDate,
        expected_date: cleaned.secondaryDate || null,
        notes: cleaned.notes,
      })
      .select('id')
      .single()
    if (!error && data) {
      inserted = { id: String(data.id) }
      break
    }
    lastError = error?.message ?? lastError
    if (!error || !/duplicate/i.test(error.message)) return { error: friendlyError(lastError) }
  }
  if (!inserted) return { error: friendlyError(lastError) }

  const { error: lineError } = await supabase.from('purchase_order_lines').insert(
    cleaned.lines.map((line) => ({
      po_id: inserted.id,
      product_id: line.productId,
      quantity: line.quantity,
      unit_cost: line.unitAmount,
      received_quantity: 0,
    })),
  )
  if (lineError) return { error: friendlyError(lineError.message), id: inserted.id }
  refresh()
  return { id: inserted.id }
}

export async function receiveOrder(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const error = await receivePurchaseOrder(supabase, id)
  if (error) return { error }
  refresh()
  return { id }
}

export async function cancelPurchaseOrder(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const { data, error } = await supabase.from('purchase_orders').select('status').eq('id', id).maybeSingle()
  if (error) return { error: friendlyError(error.message) }
  if (!data) return { error: 'Purchase order not found.' }
  if (data.status !== 'draft' && data.status !== 'ordered') {
    return { error: 'Only orders that have not been received can be cancelled.' }
  }
  const { data: lines, error: lineError } = await supabase
    .from('purchase_order_lines')
    .select('received_quantity')
    .eq('po_id', id)
  if (lineError) return { error: friendlyError(lineError.message) }
  if ((lines ?? []).some((line) => num(line.received_quantity) > 0)) {
    return { error: 'Some stock was already received, so this order can’t be cancelled.' }
  }
  const { error: updateError } = await supabase.from('purchase_orders').update({ status: 'cancelled' }).eq('id', id)
  if (updateError) return { error: friendlyError(updateError.message) }
  refresh()
  return { id }
}

export async function markPurchaseOrderPaid(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const { data: po, error } = await supabase
    .from('purchase_orders')
    .select('id, status, supplier_id')
    .eq('id', id)
    .maybeSingle()
  if (error) return { error: friendlyError(error.message) }
  if (!po) return { error: 'Purchase order not found.' }
  if (po.status !== 'received' && po.status !== 'partial') {
    return { error: 'Receive the stock before marking the bill paid.' }
  }

  const { data: lines, error: lineError } = await supabase
    .from('purchase_order_lines')
    .select('quantity, received_quantity, unit_cost')
    .eq('po_id', id)
  if (lineError) return { error: friendlyError(lineError.message) }
  const owed = roundQty(
    (lines ?? []).reduce((sum, line) => {
      const quantity = po.status === 'partial' ? num(line.received_quantity) : num(line.quantity)
      return sum + lineAmount(quantity, num(line.unit_cost))
    }, 0),
  )

  const { data: payments, error: payError } = await supabase
    .from('payments')
    .select('amount')
    .eq('po_id', id)
    .eq('direction', 'out')
  if (payError) {
    if (missingRelation(payError.message, 'payments')) {
      return {
        error:
          'Supplier payments are not turned on yet. In Supabase, run the second SQL file (002_payments_and_accounts.sql), then try again.',
      }
    }
    return { error: friendlyError(payError.message) }
  }
  const paid = roundQty((payments ?? []).reduce((sum, row) => sum + num(row.amount), 0))
  const due = roundQty(owed - paid)
  if (due <= 0) return { error: 'This bill is already paid.' }

  const { error: insertError } = await supabase.from('payments').insert({
    direction: 'out',
    supplier_id: po.supplier_id,
    po_id: id,
    amount: due,
    method: 'manual',
    payment_date: todayISO(),
  })
  if (insertError) return { error: friendlyError(insertError.message) }
  refresh()
  return { id }
}
