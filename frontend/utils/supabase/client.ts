"use client";
import { createBrowserClient } from '@supabase/ssr';

export const createSupabaseBrowserClient = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  // Use default cookie handling so server + middleware detect session cookies
  return createBrowserClient(url, anon);
};

export const supabaseBrowser = createSupabaseBrowserClient();
