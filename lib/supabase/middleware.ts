import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { hasSupabaseEnv, supabaseEnv } from '@/lib/supabase/env'

export async function updateSession(request: NextRequest) {
  if (!hasSupabaseEnv()) {
    return NextResponse.next({ request })
  }

  const { url, key } = supabaseEnv()
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options)
        })
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  const isLogin = path === '/login'

  if (!user && !isLogin) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/login'
    const next = `${path}${request.nextUrl.search}`
    if (next !== '/') redirectUrl.searchParams.set('next', next)
    return withCookies(supabaseResponse, NextResponse.redirect(redirectUrl))
  }

  if (user && isLogin) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/dashboard'
    redirectUrl.search = ''
    return withCookies(supabaseResponse, NextResponse.redirect(redirectUrl))
  }

  return supabaseResponse
}

function withCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie)
  })
  return target
}
