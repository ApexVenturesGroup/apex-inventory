import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-start justify-center px-6">
      <p className="text-sm font-semibold text-navy">Apex Ventures</p>
      <h1 className="mt-2 text-2xl font-semibold">That page is not here</h1>
      <Link href="/dashboard" className="btn btn-primary mt-6">
        Go to the dashboard
      </Link>
    </div>
  )
}
