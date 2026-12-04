'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { adjustInventory, transferInventory } from '@/lib/stock'
import { emptyToNull, friendlyError, num, roundQty } from '@/lib/format'
import type { ActionResult } from '@/lib/types'

async function session() {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  return { supabase, user: data.user }
}

function refresh() {
  revalidatePath('/', 'layout')
}

export async function saveProduct(input: {
  id?: string
  sku: string
  name: string
  description: string
  cost: number
  price: number
  serialTracked: boolean
  isActive: boolean
  reorderPoint?: number | null
  supportsReorder: boolean
}): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }

  const sku = input.sku.trim()
  const name = input.name.trim()
  if (!sku) return { error: 'Enter a SKU.' }
  if (!name) return { error: 'Enter a product name.' }
  const cost = roundQty(num(input.cost))
  const price = roundQty(num(input.price))
  if (cost < 0 || price < 0) return { error: 'Cost and price can’t be negative.' }

  const payload: Record<string, unknown> = {
    sku,
    name,
    description: emptyToNull(input.description),
    cost,
    price,
    serial_tracked: Boolean(input.serialTracked),
    is_active: Boolean(input.isActive),
  }
  if (input.supportsReorder && input.reorderPoint != null) {
    const point = roundQty(num(input.reorderPoint))
    if (point < 0) return { error: 'Reorder point can’t be negative.' }
    payload.reorder_point = point
  }

  if (input.id) {
    const { error } = await supabase.from('products').update(payload).eq('id', input.id)
    if (error) return { error: friendlyError(error.message) }
    refresh()
    return { id: input.id }
  }

  const { data, error } = await supabase.from('products').insert(payload).select('id').single()
  if (error) return { error: friendlyError(error.message) }
  refresh()
  return { id: String(data.id) }
}

export async function adjustStock(input: {
  productId: string
  warehouseId: string
  direction: 'add' | 'remove'
  quantity: number
  notes: string
}): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const quantity = roundQty(num(input.quantity))
  if (quantity <= 0) return { error: 'Enter a quantity greater than zero.' }
  if (quantity > 100000) return { error: 'That quantity looks too large.' }
  const error = await adjustInventory(supabase, {
    productId: input.productId,
    warehouseId: input.warehouseId,
    delta: input.direction === 'remove' ? -quantity : quantity,
    notes: emptyToNull(input.notes),
  })
  if (error) return { error }
  refresh()
  return {}
}

export async function transferStock(input: {
  productId: string
  fromWarehouseId: string
  toWarehouseId: string
  quantity: number
  notes: string
}): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const error = await transferInventory(supabase, {
    productId: input.productId,
    fromWarehouseId: input.fromWarehouseId,
    toWarehouseId: input.toWarehouseId,
    quantity: num(input.quantity),
    notes: emptyToNull(input.notes),
  })
  if (error) return { error }
  refresh()
  return {}
}
