'use client';

import { useState } from 'react';
import { Loader2, Mail, Trash2, UserPlus, Users, X } from 'lucide-react';
import {
  inviteMemberAction,
  removeMemberAction,
  revokeInviteAction,
} from '@/server/actions/team';
import { UpgradeModal } from './upgrade-modal';

export function TeamClient({
  initialMembers,
  initialInvites,
  maxSeats,
  planName,
}: {
  initialMembers: Array<{
    id: string;
    userId: string;
    role: string;
    email: string;
    name: string | null;
    createdAt: string;
  }>;
  initialInvites: Array<{
    id: string;
    email: string;
    role: string;
    expiresAt: string;
  }>;
  maxSeats: number;
  planName: string;
}) {
  const [members, setMembers] = useState(initialMembers);
  const [invites, setInvites] = useState(initialInvites);
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'cohost'>('cohost');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState('');

  const usedSeats = members.length + invites.length;

  const openInvite = () => {
    if (usedSeats >= maxSeats) {
      setUpgradeMessage(
        `Your ${planName} plan includes ${maxSeats} seat${maxSeats === 1 ? '' : 's'}. Upgrade to Standard or add extra seats to invite teammates.`
      );
      setUpgradeOpen(true);
      return;
    }
    setError(null);
    setModalOpen(true);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await inviteMemberAction({ email, role });
      if (!res.ok) {
        if (res.code === 'SEAT_LIMIT') {
          setModalOpen(false);
          setUpgradeMessage(res.error ?? 'Seat limit reached.');
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Failed to invite teammate');
        return;
      }
      setInvites((prev) => [
        {
          id: `temp-${Date.now()}`,
          email,
          role,
          expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
        },
        ...prev,
      ]);
      setLastInviteUrl(res.data?.inviteUrl ?? null);
      setEmail('');
      setModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Team</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite admins and cohosts to manage streams and join studio sessions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium">
            {usedSeats} of {maxSeats} seats
          </span>
          <button
            type="button"
            onClick={openInvite}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <UserPlus className="h-4 w-4" />
            <span>Invite Member</span>
          </button>
        </div>
      </div>

      {lastInviteUrl && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300"
        >
          Invitation sent! Direct invite link:{' '}
          <span className="font-mono underline">{lastInviteUrl}</span>
        </div>
      )}

      {/* Members */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>Members ({members.length})</span>
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between p-4">
              <div>
                <p className="font-medium">{m.name || m.email}</p>
                <p className="text-xs text-muted-foreground">
                  {m.email} · <span className="capitalize">{m.role}</span>
                </p>
              </div>
              {m.role !== 'owner' && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await removeMemberAction(m.id);
                    if (res.ok) setMembers((prev) => prev.filter((x) => x.id !== m.id));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-destructive hover:bg-muted"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Pending Invites */}
      {invites.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            <Mail className="h-4 w-4" />
            <span>Pending Invitations ({invites.length})</span>
          </h2>
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {invites.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="font-medium">{inv.email}</p>
                  <p className="text-xs text-muted-foreground">
                    Role: <span className="capitalize">{inv.role}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await revokeInviteAction(inv.id);
                    setInvites((prev) => prev.filter((x) => x.id !== inv.id));
                  }}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs text-destructive hover:bg-muted"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Invite Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Invite Team Member</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {error && (
              <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
            <form onSubmit={handleInvite} className="mt-4 space-y-4">
              <div>
                <label htmlFor="inv-email" className="block text-sm font-medium">
                  Email Address
                </label>
                <input
                  id="inv-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="teammate@example.com"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="inv-role" className="block text-sm font-medium">
                  Role
                </label>
                <select
                  id="inv-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'admin' | 'cohost')}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="cohost">Cohost (schedule streams &amp; host studio)</option>
                  <option value="admin">Admin (manage destinations, keys &amp; team)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Send Invite</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title="Team seat limit reached"
        message={upgradeMessage}
        requiredPlan="standard"
      />
    </div>
  );
}
