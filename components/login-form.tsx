'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { friendlyError } from '@/lib/format'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)
    setPending(true)
    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setPending(false)
    if (signInError) {
      setError(friendlyError(signInError.message))
      return
    }
    const next = searchParams.get('next') || '/dashboard'
    router.push(next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard')
    router.refresh()
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <form onSubmit={submit} className="card w-full max-w-md p-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-navy text-sm font-bold text-brass-soft">A</span>
          <div>
            <p className="text-sm font-semibold text-navy">Apex Ventures</p>
            <p className="text-xs text-stone-500">Inventory & books</p>
          </div>
        </div>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-navy">Sign in</h1>
        <p className="mt-1 text-sm text-stone-600">Use the email and password from your Supabase user.</p>
        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <label className="mt-5 block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Email</span>
          <input
            className="field"
            type="email"
            autoComplete="email"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-medium text-stone-500">Password</span>
          <input
            className="field"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-primary mt-5 w-full py-2.5" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
