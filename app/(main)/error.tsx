'use client'

export default function MainError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card max-w-xl p-6">
      <h1 className="text-lg font-semibold text-navy">Something went wrong</h1>
      <p className="mt-2 text-sm text-stone-600">{error.message || 'Refresh the page and try again.'}</p>
      <button type="button" className="btn btn-primary mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  )
}
