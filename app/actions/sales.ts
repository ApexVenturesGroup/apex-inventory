'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { cleanDocument, nextNumber } from '@/lib/documents'
import { friendlyError, lineAmount, num, roundQty, todayISO } from '@/lib/format'
import { confirmSalesInvoice, restoreInvoiceStock, voidSalesInvoice } from '@/lib/stock'
import type { ActionResult, DocumentInput } from '@/lib/types'

async function session() {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  return { supabase, user: data.user }
}

function refresh() {
  revalidatePath('/', 'layout')
}

export async function createInvoice(input: DocumentInput): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const cleaned = cleanDocument(input, 'invoice')
  if ('error' in cleaned) return { error: cleaned.error }

  let inserted: { id: string } | null = null
  let lastError = 'Could not save the invoice.'
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const number = await nextNumber(supabase, 'sales_invoices', 'invoice_number', 'INV')
    if ('error' in number) return { error: number.error }
    const { data, error } = await supabase
      .from('sales_invoices')
      .insert({
        invoice_number: number.number,
        customer_id: input.partyId,
        warehouse_id: input.warehouseId,
        status: 'draft',
        invoice_date: cleaned.docDate,
        due_date: cleaned.secondaryDate || null,
        source: cleaned.source,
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

  const productIds = cleaned.lines.map((line) => line.productId)
  const { data: products, error: productError } = await supabase.from('products').select('id, cost').in('id', productIds)
  if (productError) return { error: friendlyError(productError.message), id: inserted.id }
  const costs = new Map((products ?? []).map((product) => [String(product.id), num(product.cost)]))
  const { error: lineError } = await supabase.from('sales_invoice_lines').insert(
    cleaned.lines.map((line) => ({
      invoice_id: inserted.id,
      product_id: line.productId,
      quantity: line.quantity,
      unit_price: line.unitAmount,
      unit_cost: costs.get(line.productId) ?? null,
    })),
  )
  if (lineError) return { error: friendlyError(lineError.message), id: inserted.id }

  if (input.confirm) {
    const confirmError = await confirmSalesInvoice(supabase, inserted.id)
    if (confirmError) return { error: confirmError, id: inserted.id }
  }
  refresh()
  return { id: inserted.id }
}

export async function confirmInvoice(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const error = await confirmSalesInvoice(supabase, id)
  if (error) return { error }
  refresh()
  return { id }
}

export async function voidInvoice(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const error = await voidSalesInvoice(supabase, id)
  if (error) return { error }
  refresh()
  return { id }
}

export async function deleteDraftInvoice(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const { data, error } = await supabase.from('sales_invoices').select('status').eq('id', id).maybeSingle()
  if (error) return { error: friendlyError(error.message) }
  if (!data) return { error: 'Invoice not found.' }
  if (data.status !== 'draft') return { error: 'Only drafts can be deleted.' }
  const restored = await restoreInvoiceStock(supabase, id)
  if (restored) return { error: restored }
  const { error: deleteError } = await supabase.from('sales_invoices').delete().eq('id', id)
  if (deleteError) return { error: friendlyError(deleteError.message) }
  refresh()
  return {}
}

export async function markInvoicePaid(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const { data: invoice, error } = await supabase
    .from('sales_invoices')
    .select('id, status, customer_id')
    .eq('id', id)
    .maybeSingle()
  if (error) return { error: friendlyError(error.message) }
  if (!invoice) return { error: 'Invoice not found.' }
  if (invoice.status === 'paid') return { error: 'This invoice is already paid.' }
  if (invoice.status !== 'sent') return { error: 'Confirm the invoice before marking it paid.' }

  const { data: lines, error: lineError } = await supabase
    .from('sales_invoice_lines')
    .select('quantity, unit_price')
    .eq('invoice_id', id)
  if (lineError) return { error: friendlyError(lineError.message) }
  const total = roundQty((lines ?? []).reduce((sum, line) => sum + lineAmount(num(line.quantity), num(line.unit_price)), 0))

  const { error: updateError } = await supabase.from('sales_invoices').update({ status: 'paid' }).eq('id', id)
  if (updateError) return { error: friendlyError(updateError.message) }

  await supabase.from('payments').insert({
    direction: 'in',
    customer_id: invoice.customer_id,
    invoice_id: id,
    amount: total,
    method: 'manual',
    payment_date: todayISO(),
  })

  refresh()
  return { id }
}

export async function undoInvoicePayment(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const { data: invoice, error } = await supabase.from('sales_invoices').select('status').eq('id', id).maybeSingle()
  if (error) return { error: friendlyError(error.message) }
  if (!invoice) return { error: 'Invoice not found.' }
  if (invoice.status !== 'paid') return { error: 'This invoice is not marked paid.' }
  const { error: updateError } = await supabase.from('sales_invoices').update({ status: 'sent' }).eq('id', id)
  if (updateError) return { error: friendlyError(updateError.message) }
  await supabase.from('payments').delete().eq('invoice_id', id)
  refresh()
  return { id }
}
