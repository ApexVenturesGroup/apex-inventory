'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Scale,
  Truck,
  Users,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { cx } from '@/lib/cx'

const LINKS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/inventory', label: 'Inventory', icon: Package },
  { href: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
  { href: '/invoices', label: 'Invoices', icon: FileText },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/suppliers', label: 'Suppliers', icon: Truck },
  { href: '/ar-ap', label: 'AR / AP', icon: Scale },
]

export function Shell({ email, children }: { email: string; children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 z-30 border-b border-white/10 bg-navy md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-b-0">
        <div className="flex items-center gap-2.5 px-4 py-4">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brass text-sm font-bold text-navy">A</span>
          <span>
            <span className="block text-sm font-semibold leading-tight text-white">Apex Ventures</span>
            <span className="block text-xs text-white/55">Inventory & books</span>
          </span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-3 md:flex-1 md:flex-col md:overflow-visible md:px-3">
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cx(
                  'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium',
                  active ? 'bg-white/10 text-white' : 'text-white/70 hover:bg-white/5 hover:text-white',
                )}
              >
                <Icon size={16} strokeWidth={2} />
                {link.label}
              </Link>
            )
          })}
        </nav>
        <div className="hidden items-center justify-between gap-2 border-t border-white/10 px-4 py-4 md:flex">
          <p className="truncate text-xs text-white/60" title={email}>
            {email}
          </p>
          <button type="button" onClick={signOut} className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </div>
    </div>
  )
}
