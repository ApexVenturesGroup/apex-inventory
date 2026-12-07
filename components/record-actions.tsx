'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { markPurchaseOrderPaid, cancelPurchaseOrder, receiveOrder } from '@/app/actions/purchasing'
import {
  confirmInvoice,
  deleteDraftInvoice,
  markInvoicePaid,
  undoInvoicePayment,
  voidInvoice,
} from '@/app/actions/sales'
import type { ActionResult } from '@/lib/types'

function useAction() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function run(confirmText: string | null, action: () => Promise<ActionResult>, after?: () => void) {
    if (confirmText && !window.confirm(confirmText)) return
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result.error) setError(result.error)
      else if (after) after()
      else router.refresh()
    })
  }

  return { error, pending, run, router }
}

export function InvoiceActions({ id, status }: { id: string; status: string }) {
  const { error, pending, run, router } = useAction()
  return (
    <div className="no-print mb-4 flex flex-wrap items-center gap-2">
      {status === 'draft' ? (
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => run('Confirm this invoice and remove the stock?', () => confirmInvoice(id))}>
          Confirm and ship
        </button>
      ) : null}
      {status === 'sent' ? (
        <button type="button" className="btn btn-primary" disabled={pending} onClick={() => run('Mark this invoice paid?', () => markInvoicePaid(id))}>
          Mark paid
        </button>
      ) : null}
      {status === 'paid' ? (
        <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => run('Mark this invoice unpaid again?', () => undoInvoicePayment(id))}>
          Undo payment
        </button>
      ) : null}
      {status === 'sent' ? (
        <button type="button" className="btn btn-danger" disabled={pending} onClick={() => run('Void this invoice and put the stock back?', () => voidInvoice(id))}>
          Void
        </button>
      ) : null}
      {status === 'draft' ? (
        <button
          type="button"
          className="btn btn-danger"
          disabled={pending}
          onClick={() => run('Delete this draft?', () => deleteDraftInvoice(id), () => router.push('/invoices'))}
        >
          Delete draft
        </button>
      ) : null}
      <Link href={`/print/invoices/${id}`} className="btn btn-ghost">
        Print
      </Link>
      {error ? <p className="w-full text-sm text-red-800">{error}</p> : null}
    </div>
  )
}

export function PurchaseOrderActions({
  id,
  status,
  warehouseName,
}: {
  id: string
  status: string
  warehouseName: string
}) {
  const { error, pending, run } = useAction()
  const canReceive = status === 'draft' || status === 'ordered' || status === 'partial'
  const canCancel = status === 'draft' || status === 'ordered'
  const canPay = status === 'received' || status === 'partial'
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {canReceive ? (
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() => run(`Receive all remaining items into ${warehouseName}?`, () => receiveOrder(id))}
        >
          Receive stock
        </button>
      ) : null}
      {canPay ? (
        <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => run('Record this supplier bill as paid?', () => markPurchaseOrderPaid(id))}>
          Mark bill paid
        </button>
      ) : null}
      {canCancel ? (
        <button type="button" className="btn btn-danger" disabled={pending} onClick={() => run('Cancel this purchase order?', () => cancelPurchaseOrder(id))}>
          Cancel order
        </button>
      ) : null}
      {error ? <p className="w-full text-sm text-red-800">{error}</p> : null}
    </div>
  )
}
