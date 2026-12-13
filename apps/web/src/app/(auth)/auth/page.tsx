'use client';

import { useState } from 'react';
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

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Google sign-in requires Supabase OAuth configuration.');
      return;
    }
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (oauthErr) setError(oauthErr.message);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/landing" className="mb-6">
        <CastwaveLogo variant="stacked" size={140} />
      </Link>

      {/* Cream focal card on deep emerald */}
      <div className="cream-card w-full max-w-md p-7 sm:p-9">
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

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleMagicLink}
            className="flex items-center justify-center gap-2 rounded-full border border-ink/20 bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-ink/5"
          >
            <Mail className="h-4 w-4" strokeWidth={1.5} />
            <span>Magic link</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="flex items-center justify-center gap-2 rounded-full border border-ink/20 bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-ink/5"
          >
            <span>Google</span>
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
