import { friendlyError } from '@/lib/format'

export function Banner({ error, notice }: { error?: string; notice?: string }) {
  if (!error && !notice) return null
  if (error) {
    return (
      <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
        {friendlyError(error)}
      </p>
    )
  }
  return <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>
}

export function DatabaseError({ message }: { message: string }) {
  const blocked = /permission denied|row-level security|42501/i.test(message)
  return (
    <div className="card max-w-2xl p-6">
      <h1 className="text-lg font-semibold text-navy">The app could not read the database</h1>
      {blocked ? (
        <>
          <p className="mt-2 text-sm text-stone-600">
            The tables are there, but a signed-in user is not allowed to use them yet. That is fixed by the SQL files in
            this project.
          </p>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-stone-800">
            <li>In Supabase, open SQL Editor and click New query.</li>
            <li>Paste everything in supabase/migrations/001_security.sql and click Run.</li>
            <li>New query again. Paste supabase/migrations/002_payments_and_accounts.sql and click Run.</li>
            <li>Refresh this page.</li>
          </ol>
        </>
      ) : (
        <p className="mt-2 text-sm text-stone-600">
          Check that the Supabase URL in Vercel is the project URL, then refresh.
        </p>
      )}
      <p className="mt-4 font-mono text-xs text-stone-500">{message}</p>
    </div>
  )
}

export function SetupRequired() {
  return (
    <div className="mx-auto flex min-h-screen max-w-xl items-center px-4">
      <div className="card p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-brass">Apex Ventures</p>
        <h1 className="mt-2 text-xl font-semibold text-navy">Connect this site to Supabase</h1>
        <p className="mt-2 text-sm text-stone-600">
          The site is missing its database connection. Add these two settings, then redeploy.
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-stone-800">
          <li>Vercel → this project → Settings → Environment Variables.</li>
          <li>
            Add <span className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_URL</span> (Supabase → Project Settings → API
            → Project URL).
          </li>
          <li>
            Add <span className="font-mono text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> (the publishable key, or the
            anon public key). Do not use the secret key.
          </li>
          <li>Redeploy the project so the new settings are picked up.</li>
        </ol>
      </div>
    </div>
  )
}
