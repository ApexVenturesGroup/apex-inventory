import { COMPANY, LOW_STOCK_DEFAULT, SOURCE_LABEL } from '@/lib/constants'

export function num(value: unknown): number {
  if (value == null || value === '') return 0
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

export function roundQty(value: number): number {
  return Math.round(value * 100) / 100
}

export function lineAmount(quantity: number, unit: number): number {
  return Math.round(quantity * unit * 100) / 100
}

export function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

export function qty(value: number): string {
  if (Number.isInteger(value)) return value.toLocaleString('en-US')
  return value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

export function todayISO(timeZone = COMPANY.timezone): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1))
  dt.setUTCDate(dt.getUTCDate() + days)
  return dt.toISOString().slice(0, 10)
}

export function termsToDays(terms: string | null | undefined): number {
  if (!terms) return 30
  if (/receipt/i.test(terms)) return 0
  const match = terms.match(/(\d+)/)
  return match ? Number(match[1]) : 30
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return value
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatWhen(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: COMPANY.timezone,
  })
}

export function greeting(timeZone = COMPANY.timezone): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(new Date()),
  )
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Days past the due date. Zero or negative means not yet due. */
export function daysPastDue(due: string | null | undefined, today: string): number {
  if (!due) return 0
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return 0
  return Math.floor(ms / 86_400_000)
}

export type AgingKey = 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90'

export const AGING_LABEL: Record<AgingKey, string> = {
  current: 'Current',
  d1_30: '1–30 days',
  d31_60: '31–60 days',
  d61_90: '61–90 days',
  d90: 'Over 90',
}

export const AGING_ORDER: AgingKey[] = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90']

export function agingBucket(days: number): AgingKey {
  if (days <= 0) return 'current'
  if (days <= 30) return 'd1_30'
  if (days <= 60) return 'd31_60'
  if (days <= 90) return 'd61_90'
  return 'd90'
}

export function sourceLabel(source: string | null | undefined): string {
  if (!source) return 'Wholesale'
  return SOURCE_LABEL[source] ?? source
}

export function reorderThreshold(value: unknown): number {
  if (value == null || value === '') return LOW_STOCK_DEFAULT
  return num(value)
}

export function describeMovement(movement: {
  movement_type: string
  quantity: number
  sku: string
  from_code: string | null
  to_code: string | null
}): string {
  const amount = `${qty(movement.quantity)} × ${movement.sku}`
  switch (movement.movement_type) {
    case 'purchase':
      return `Received ${amount} into ${movement.to_code ?? 'warehouse'}`
    case 'sale':
      return `Sold ${amount} from ${movement.from_code ?? 'warehouse'}`
    case 'sale_return':
      return `Returned ${amount} to ${movement.to_code ?? 'warehouse'}`
    case 'transfer':
      return `Moved ${amount} from ${movement.from_code ?? '—'} to ${movement.to_code ?? '—'}`
    case 'adjustment':
      return movement.to_code
        ? `Added ${amount} at ${movement.to_code}`
        : `Removed ${amount} at ${movement.from_code ?? 'warehouse'}`
    default:
      return `${movement.movement_type} ${amount}`
  }
}

export function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed ? trimmed : null
}

export function friendlyError(message: string): string {
  if (/permission denied|row-level security|42501/i.test(message)) {
    return 'The database blocked this. In Supabase, open the SQL Editor, run file 001_security.sql, then try again.'
  }
  if (/reorder_point/i.test(message) && /does not exist|schema cache|Could not find/i.test(message)) {
    return 'Reorder point is not in the database yet. Run file 002_payments_and_accounts.sql, then try again.'
  }
  if (/duplicate key/i.test(message) && /sku/i.test(message)) {
    return 'That SKU is already used. Pick a different SKU.'
  }
  if (/duplicate key/i.test(message) && /(invoice_number|po_number)/i.test(message)) {
    return 'That number was just used. Please save again.'
  }
  if (/invalid login credentials/i.test(message)) {
    return 'That email or password is not right.'
  }
  if (/email not confirmed/i.test(message)) {
    return 'This user is not confirmed yet. In Supabase, open Authentication → Users and confirm the user, or create the user with Auto Confirm turned on.'
  }
  return message
}

export function missingRelation(message: string, table: string): boolean {
  return new RegExp(table, 'i').test(message) && /schema cache|does not exist|could not find|relation/i.test(message)
}
