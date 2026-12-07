import { Suspense } from 'react'
import { LoginForm } from '@/components/login-form'
import { SetupRequired } from '@/components/feedback'
import { hasSupabaseEnv } from '@/lib/supabase/env'

export const metadata = { title: 'Sign in' }

export default function LoginPage() {
  if (!hasSupabaseEnv()) return <SetupRequired />
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper" />}>
      <LoginForm />
    </Suspense>
  )
}
