import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

function getSupabaseEnv() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    console.error('[middleware] Invalid or missing NEXT_PUBLIC_SUPABASE_URL');
    return null;
  }
  if (!anon || anon.split('.').length < 3) {
    console.error('[middleware] Invalid or missing NEXT_PUBLIC_SUPABASE_ANON_KEY');
    return null;
  }
  return { url, anon };
}

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const env = getSupabaseEnv();
  let session = null as any;
  if (env) {
    try {
      const supabase = createServerClient(env.url, env.anon, {
        cookies: {
          get: (name: string) => req.cookies.get(name)?.value,
          set: (name: string, value: string, options: any) => {
            res.cookies.set({ name, value, ...options });
          },
          remove: (name: string, options: any) => {
            res.cookies.set({ name, value: '', ...options });
          }
        }
      });
      const { data } = await supabase.auth.getSession();
      session = data.session;
    } catch (e) {
      console.error('[middleware] Supabase client init error', e);
    }
  }

  const url = req.nextUrl.clone();
  if (url.pathname.startsWith('/dashboard') && !session) {
    url.pathname = '/';
    return NextResponse.redirect(url);
  }
  if (url.pathname === '/' && session) {
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = {
  matcher: ['/dashboard/:path*', '/']
};
