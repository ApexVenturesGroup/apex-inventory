import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SOURCES } from '@/lib/constants'
import { emptyToNull, friendlyError, num, roundQty, todayISO } from '@/lib/format'
import type { DocumentInput, LineInput } from '@/lib/types'

export function cleanLines(lines: LineInput[], priceLabel: string): { lines: LineInput[] } | { error: string } {
  const cleaned: LineInput[] = []
  for (const line of lines) {
    if (!line.productId) continue
    const quantity = roundQty(num(line.quantity))
    const unitAmount = roundQty(num(line.unitAmount))
    if (quantity <= 0) return { error: 'Every line needs a quantity greater than zero.' }
    if (quantity > 100000) return { error: 'That quantity looks too large.' }
    if (!Number.isFinite(unitAmount) || unitAmount < 0 || unitAmount > 10000000) {
      return { error: `Check the ${priceLabel} on each line.` }
    }
    cleaned.push({ productId: line.productId, quantity, unitAmount })
  }
  if (!cleaned.length) return { error: 'Add at least one product line.' }
  return { lines: cleaned }
}

export function cleanDocument(input: DocumentInput, kind: 'invoice' | 'po') {
  if (!input.partyId) return { error: kind === 'invoice' ? 'Choose a customer.' : 'Choose a supplier.' }
  if (!input.warehouseId) return { error: 'Choose a warehouse.' }
  const lines = cleanLines(input.lines, kind === 'invoice' ? 'price' : 'cost')
  if ('error' in lines) return lines
  const docDate = /^\d{4}-\d{2}-\d{2}$/.test(input.docDate) ? input.docDate : todayISO()
  const secondaryDate = /^\d{4}-\d{2}-\d{2}$/.test(input.secondaryDate) ? input.secondaryDate : ''
  const source = SOURCES.some((item) => item.value === input.source) ? input.source : 'wholesale'
  return {
    docDate,
    secondaryDate,
    source,
    notes: emptyToNull(input.notes)?.slice(0, 2000) ?? null,
    lines: lines.lines,
  }
}

export async function nextNumber(
  supabase: SupabaseClient,
  table: 'sales_invoices' | 'purchase_orders',
  column: 'invoice_number' | 'po_number',
  prefix: 'INV' | 'PO',
): Promise<{ number: string } | { error: string }> {
  const { data, error } = await supabase.from(table).select(column).order('created_at', { ascending: false }).limit(200)
  if (error) return { error: friendlyError(error.message) }
  let max = 0
  const pattern = new RegExp(`^${prefix}-(\\d+)$`)
  for (const row of data ?? []) {
    const value = String((row as Record<string, unknown>)[column] ?? '')
    const match = value.match(pattern)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return { number: `${prefix}-${String(max + 1).padStart(5, '0')}` }
}
