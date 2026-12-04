export const COMPANY = {
  name: 'Apex Ventures',
  tagline: 'Electronics wholesale',
  timezone: 'America/New_York',
}

/** Used when products.reorder_point does not exist yet. */
export const LOW_STOCK_DEFAULT = 5

export const SOURCES = [
  { value: 'wholesale', label: 'Wholesale' },
  { value: 'bestbuy', label: 'Best Buy' },
  { value: 'ebay', label: 'eBay' },
  { value: 'walmart', label: 'Walmart' },
] as const

export type SourceValue = (typeof SOURCES)[number]['value']

export const SOURCE_LABEL: Record<string, string> = {
  wholesale: 'Wholesale',
  bestbuy: 'Best Buy',
  ebay: 'eBay',
  walmart: 'Walmart',
  manual: 'Manual',
}

export const PAYMENT_TERMS = ['Due on receipt', 'Net 15', 'Net 30', 'Net 45', 'Net 60']

export const INVOICE_STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  sent: 'Unpaid',
  paid: 'Paid',
  void: 'Void',
}

export const PO_STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  ordered: 'Ordered',
  partial: 'Partial',
  received: 'Received',
  cancelled: 'Cancelled',
}
