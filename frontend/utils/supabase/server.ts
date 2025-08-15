import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

function getSupabaseEnv() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error('Missing or invalid NEXT_PUBLIC_SUPABASE_URL');
  }
  if (!anon || anon.split('.').length < 3) {
    throw new Error('Missing or invalid NEXT_PUBLIC_SUPABASE_ANON_KEY');
  }
  return { url, anon };
}

export const createSupabaseServerClient = () => {
  const { url, anon } = getSupabaseEnv();
  const cookieStore = cookies();
  return createServerClient(url, anon, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: any) {
        cookieStore.set({ name, value, ...options });
      },
      remove(name: string, options: any) {
        cookieStore.set({ name, value: '', ...options });
      }
    }
  });
};
