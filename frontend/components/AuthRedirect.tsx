"use client";
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

// Redirects to target (default /dashboard) on the client as soon as a user session exists.
// Acts as a fallback when the OAuth provider returns the user to '/' but
// the server render had no session yet (cookie race) or redirectTo was not honored.
export default function AuthRedirect({ to = '/dashboard' }: { to?: string }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && user && pathname === '/') {
      router.replace(to);
    }
  }, [user, loading, pathname, router, to]);

  return null;
}
