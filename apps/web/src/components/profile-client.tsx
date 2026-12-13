'use client';

import { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { updateProfileAction } from '@/server/actions/profile';

export function ProfileClient({
  initialEmail,
  initialName,
  initialTheme,
}: {
  initialEmail: string;
  initialName: string;
  initialTheme: 'system' | 'light' | 'dark';
}) {
  const [name, setName] = useState(initialName);
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>(initialTheme);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await updateProfileAction({ name, theme });
      if (!res.ok) {
        setError(res.error ?? 'Failed to save profile');
        return;
      }
      setNotice('Profile updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your display name and appearance preference.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <label className="block text-sm font-medium text-muted-foreground">Email</label>
          <input
            type="email"
            readOnly
            value={initialEmail}
            className="mt-1 w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="profile-name" className="block text-sm font-medium">
            Display Name
          </label>
          <input
            id="profile-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="profile-theme" className="block text-sm font-medium">
            Theme Preference
          </label>
          <select
            id="profile-theme"
            value={theme}
            onChange={(e) => setTheme(e.target.value as 'system' | 'light' | 'dark')}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>Save Profile</span>
        </button>
      </form>
    </div>
  );
}
