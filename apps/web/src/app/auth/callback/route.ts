import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { ensureUserProvisioned } from '@/server/auth';

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const next = req.nextUrl.searchParams.get('next') ?? '/';

  if (code && isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase!.auth.exchangeCodeForSession(code);
    if (!error && data.user?.email) {
      await ensureUserProvisioned({
        userId: data.user.id,
        email: data.user.email,
        name: (data.user.user_metadata?.full_name as string | undefined) ?? null,
      });
    }
  }

  return NextResponse.redirect(new URL(next, req.url));
}
