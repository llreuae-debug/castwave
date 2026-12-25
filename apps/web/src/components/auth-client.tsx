'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, Loader2 } from 'lucide-react';
import { CastwaveLogo } from '@/components/castwave-logo';
import { GlassTabs } from '@/components/ui/glass-tabs';
import {
  sendMagicLinkAction,
  signInAction,
  signUpAction,
} from '@/server/actions/auth';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export function AuthClient() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('signed_out') === '1') {
      setNotice('You have been signed out securely.');
    }
    const err = params.get('error');
    if (!err) return;
    const origin = window.location.origin;
    const messages: Record<string, string> = {
      google_not_configured: `Google Sign-In is temporarily unavailable. Contact support or configure ${origin}/api/auth/google/callback.`,
      google_oauth_cancelled: 'Google sign-in was cancelled. Click Continue with Google to try again.',
      google_oauth_state: 'Your sign-in session expired for security. Please try again.',
      google_email_unverified: 'Your Google account email address must be verified before signing in.',
      database_not_configured:
        'Authentication service is currently finishing setup. Please try again in a moment.',
      google_oauth_failed:
        'Could not complete Google sign-in. Please try again.',
    };
    setError(messages[err] ?? 'Authentication failed. Please try again.');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res =
        mode === 'signup'
          ? await signUpAction({ email, password, name: name || undefined })
          : await signInAction({ email, password });

      if (!res.ok) {
        setError(res.error ?? 'Authentication failed');
        return;
      }
      router.push('/');
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await sendMagicLinkAction({ email });
      if (!res.ok) {
        setError(res.error ?? 'Could not send magic link');
        return;
      }
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        setNotice('Check your inbox for your sign-in link.');
      } else {
        router.push('/');
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setGoogleLoading(false);
      }
      return;
    }
    // Direct Google OAuth 2.0 + PKCE flow via GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
    window.location.href = '/api/auth/google/start';
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/landing" className="mb-6">
        <CastwaveLogo variant="stacked" size={140} />
      </Link>

      {/* Frosted cream focal glass card on deep emerald */}
      <div className="glass glass--focal w-full max-w-md rounded-[28px] p-7 sm:p-9">
        <h1 className="font-display text-2xl font-normal uppercase tracking-[0.08em] text-ink">
          {mode === 'signin' ? 'Welcome back' : 'Create your account'}
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          {mode === 'signin'
            ? 'Sign in to manage your broadcasts and destinations.'
            : 'Start multistreaming in minutes on the Free plan.'}
        </p>

        <div className="mt-5">
          <GlassTabs
            variant="light"
            fullWidth
            value={mode}
            onChange={(next) => {
              setMode(next);
              setError(null);
            }}
            options={[
              { id: 'signin', label: 'Sign in' },
              { id: 'signup', label: 'Sign up' },
            ]}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 rounded-xl border border-emerald-700/30 bg-emerald-700/10 px-3 py-2 text-sm text-emerald-900">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="name" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Name
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="mt-1 w-full rounded-xl border border-ink/20 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60"
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-xl border border-ink/20 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-xl border border-ink/20 bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="metal copper-pill flex w-full items-center justify-center gap-2 px-5 py-3 text-sm disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{mode === 'signin' ? 'Sign in' : 'Create account'}</span>
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-ink/15" />
          <span className="text-xs text-ink-muted">or continue with</span>
          <div className="h-px flex-1 bg-ink/15" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={loading || googleLoading}
            onClick={handleMagicLink}
            className="flex items-center justify-center gap-2 rounded-full border border-ink/20 bg-white px-4 py-2.5 text-xs font-semibold text-ink transition hover:bg-ink/5 disabled:opacity-60"
          >
            <Mail className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>Magic link</span>
          </button>
          <button
            type="button"
            disabled={loading || googleLoading}
            onClick={handleGoogle}
            aria-label={
              mode === 'signup' ? 'Sign up with Google' : 'Sign in with Google'
            }
            className="flex items-center justify-center gap-2 rounded-full border border-ink/20 bg-white px-4 py-2.5 text-xs font-semibold text-ink shadow-xs transition hover:bg-ink/5 disabled:opacity-60"
          >
            {googleLoading ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>Connecting…</span>
              </>
            ) : (
              <>
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.09A12 12 0 0 0 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.61H1.29a12 12 0 0 0 0 10.78l4-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.09c.94-2.84 3.59-4.95 6.71-4.95z"
                  />
                </svg>
                <span>{mode === 'signup' ? 'Sign up with Google' : 'Google'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-5 text-xs text-copper-300/80">
        <Link href="/landing" className="hover:text-copper-100">
          Home
        </Link>
        <Link href="/pricing" className="hover:text-copper-100">
          Pricing
        </Link>
        <Link href="/terms" className="hover:text-copper-100">
          Terms
        </Link>
        <Link href="/privacy" className="hover:text-copper-100">
          Privacy
        </Link>
      </div>
    </div>
  );
}
