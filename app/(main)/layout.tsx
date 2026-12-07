import { Shell } from '@/components/shell'
import { SetupRequired } from '@/components/feedback'
import { hasSupabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabaseEnv()) return <SetupRequired />
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  return <Shell email={data.user?.email ?? 'Account'}>{children}</Shell>
}
