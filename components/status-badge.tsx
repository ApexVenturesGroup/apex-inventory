import { INVOICE_STATUS_LABEL, PO_STATUS_LABEL } from '@/lib/constants'
import { cx } from '@/lib/cx'

const TONE: Record<string, string> = {
  draft: 'bg-stone-100 text-stone-700',
  sent: 'bg-sky-50 text-sky-900',
  paid: 'bg-emerald-50 text-emerald-800',
  void: 'bg-stone-100 text-stone-500',
  ordered: 'bg-sky-50 text-sky-900',
  partial: 'bg-amber-50 text-amber-900',
  received: 'bg-emerald-50 text-emerald-800',
  cancelled: 'bg-stone-100 text-stone-500',
}

export function StatusBadge({ status, overdue = false }: { status: string; overdue?: boolean }) {
  if (overdue && status !== 'paid' && status !== 'void' && status !== 'cancelled' && status !== 'received') {
    return <span className="inline-flex rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800">Overdue</span>
  }
  const label = INVOICE_STATUS_LABEL[status] ?? PO_STATUS_LABEL[status] ?? status
  return (
    <span className={cx('inline-flex rounded-full px-2 py-0.5 text-xs font-semibold', TONE[status] ?? 'bg-stone-100 text-stone-700')}>
      {label}
    </span>
  )
}
