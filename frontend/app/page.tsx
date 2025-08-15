import { createSupabaseServerClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import LoginButton from '@/components/LoginButton';
import Header from '@/components/Header';
import AuthRedirect from '@/components/AuthRedirect';

export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  const supabase = createSupabaseServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    redirect('/dashboard');
  }
  return (
    <main className="flex flex-col flex-1">
      <Header />
      {/* Client-side redirect fallback once auth state becomes available */}
      <AuthRedirect to="/dashboard" />
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-6">
          <h2 className="text-3xl font-bold">Share. Track. Settle.</h2>
          <p className="text-gray-600">Split group expenses effortlessly and settle up with confidence.</p>
          <div>
            <LoginButton />
          </div>
        </div>
      </div>
    </main>
  );
}
