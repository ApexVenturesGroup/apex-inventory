'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { emptyToNull, friendlyError } from '@/lib/format'
import type { ActionResult } from '@/lib/types'

async function session() {
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  return { supabase, user: data.user }
}

function refresh() {
  revalidatePath('/', 'layout')
}

export async function saveCustomer(input: {
  id?: string
  name: string
  email?: string
  phone?: string
  billingAddress?: string
  shippingAddress?: string
  paymentTerms?: string
}): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const name = input.name.trim()
  if (!name) return { error: 'Enter a customer name.' }
  const payload = {
    name,
    email: emptyToNull(input.email),
    phone: emptyToNull(input.phone),
    billing_address: emptyToNull(input.billingAddress),
    shipping_address: emptyToNull(input.shippingAddress),
    payment_terms: input.paymentTerms?.trim() || 'Net 30',
  }
  if (input.id) {
    const { error } = await supabase.from('customers').update(payload).eq('id', input.id)
    if (error) return { error: friendlyError(error.message) }
    refresh()
    return { id: input.id }
  }
  const { data, error } = await supabase.from('customers').insert(payload).select('id').single()
  if (error) return { error: friendlyError(error.message) }
  refresh()
  return { id: String(data.id) }
}

export async function deleteCustomer(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const { error } = await supabase.from('customers').delete().eq('id', id)
  if (error) {
    if (/foreign key|violates/i.test(error.message)) {
      return { error: 'This customer is already on an invoice, so they can’t be deleted. Rename them instead.' }
    }
    return { error: friendlyError(error.message) }
  }
  refresh()
  return {}
}

export async function saveSupplier(input: {
  id?: string
  name: string
  email?: string
  phone?: string
  address?: string
  paymentTerms?: string
}): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const name = input.name.trim()
  if (!name) return { error: 'Enter a supplier name.' }
  const payload = {
    name,
    email: emptyToNull(input.email),
    phone: emptyToNull(input.phone),
    address: emptyToNull(input.address),
    payment_terms: input.paymentTerms?.trim() || 'Net 30',
  }
  if (input.id) {
    const { error } = await supabase.from('suppliers').update(payload).eq('id', input.id)
    if (error) return { error: friendlyError(error.message) }
    refresh()
    return { id: input.id }
  }
  const { data, error } = await supabase.from('suppliers').insert(payload).select('id').single()
  if (error) return { error: friendlyError(error.message) }
  refresh()
  return { id: String(data.id) }
}

export async function deleteSupplier(id: string): Promise<ActionResult> {
  const { supabase, user } = await session()
  if (!user) return { error: 'Please sign in again.' }
  const { error } = await supabase.from('suppliers').delete().eq('id', id)
  if (error) {
    if (/foreign key|violates/i.test(error.message)) {
      return { error: 'This supplier is already on a purchase order, so they can’t be deleted. Rename them instead.' }
    }
    return { error: friendlyError(error.message) }
  }
  refresh()
  return {}
}
