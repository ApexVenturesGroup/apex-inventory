import { SetupRequired } from '@/components/feedback'
import { hasSupabaseEnv } from '@/lib/supabase/env'

export const dynamic = 'force-dynamic'

export default function PrintLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabaseEnv()) return <SetupRequired />
  return <div className="min-h-screen bg-stone-200 px-4 py-8 print:bg-white print:p-0">{children}</div>
}
