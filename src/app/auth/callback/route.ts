import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Landing point for email links (password reset). The link carries a one-time code; we exchange it
 * for a session here, store the session cookies on the response, then continue to `next`.
 */
/** The public origin the browser used. Behind a proxy request.url can carry an internal host, so read the headers first. */
function publicOrigin(request: NextRequest) {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!host) return request.nextUrl.origin;
  const proto = request.headers.get('x-forwarded-proto') ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https');
  return `${proto}://${host}`;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = publicOrigin(request);
  const code = searchParams.get('code');
  const raw = searchParams.get('next') ?? '/profile';
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/profile';
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const failed = NextResponse.redirect(`${origin}/forgot-password?error=link`);
  if (!code || !url || !key) return failed;

  const response = NextResponse.redirect(`${origin}${next}`);
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list: { name: string; value: string; options: CookieOptions }[]) =>
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options)),
    },
  });
  const { error } = await sb.auth.exchangeCodeForSession(code);
  return error ? failed : response;
}
