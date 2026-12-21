import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  Search,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type AdminUserRecord,
  subscribeToAdminUsers,
  toggleUserBlocked,
} from '../../lib/adminRtdb';
import { AdminCopyButton, formatINR } from './AdminShared';

interface UsersTabProps {
  copiedKey: string | null;
  onCopied: (id: string) => void;
  showToast: (kind: 'ok' | 'err', text: string) => void;
}

export function UsersTab({ copiedKey, onCopied, showToast }: UsersTabProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToAdminUsers(
      (items) => {
        setUsers(items);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      },
    );
    return unsub;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q),
    );
  }, [users, search]);

  const handleToggleBlock = async (user: AdminUserRecord) => {
    setBusyId(user.id);
    try {
      await toggleUserBlocked(user.id, !user.isBlocked);
      showToast('ok', `${user.name} ${!user.isBlocked ? 'blocked' : 'unblocked'}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update user.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#111111]">
            Users / Riders ({users.length})
          </h2>
          <p className="text-xs text-neutral-500">Live records from /users</p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email, ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E5DF] text-xs font-medium text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#111111]"
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 flex items-center justify-center gap-2.5 text-sm text-neutral-600">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading riders...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 text-center text-sm text-neutral-500">
          No riders found.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((user) => {
            const busy = busyId === user.id;
            return (
              <article
                key={user.id}
                className="rounded-2xl bg-white border border-[#E5E5DF] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-extrabold text-[#111111] truncate">
                      {user.name}
                    </h3>
                    <p className="text-[11px] text-neutral-500 tabular-nums truncate">ID: {user.id}</p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 ${
                      user.isBlocked ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {user.status}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7F4] px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#111111] tabular-nums truncate">
                      <Phone className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                      {user.phone || '—'}
                    </span>
                    {user.phone && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={`tel:${user.phone}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111111] text-[#FFD600] text-[11px] font-bold"
                        >
                          <Phone className="w-3 h-3" /> Call
                        </a>
                        <AdminCopyButton
                          id={`u_phone_${user.id}`}
                          label="Phone"
                          value={user.phone}
                          copiedKey={copiedKey}
                          onCopied={onCopied}
                        />
                      </div>
                    )}
                  </div>

                  {user.email && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7F4] px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700 truncate">
                        <Mail className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                        {user.email}
                      </span>
                      <AdminCopyButton
                        id={`u_email_${user.id}`}
                        label="Email"
                        value={user.email}
                        copiedKey={copiedKey}
                        onCopied={onCopied}
                      />
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E5E5DF] flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111111] tabular-nums">
                    <Wallet className="w-4 h-4 text-neutral-600" />
                    Wallet: {formatINR(user.walletBalance)}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleToggleBlock(user)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60 ${
                      user.isBlocked
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-red-600 hover:bg-red-700 text-white'
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : user.isBlocked ? (
                      <UserCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Ban className="w-3.5 h-3.5" />
                    )}
                    {user.isBlocked ? 'Unblock' : 'Block'}
                  </button>
                </div>

                {user.createdAt && (
                  <p className="text-[10px] text-neutral-400 tabular-nums inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    Joined {user.createdAt.toLocaleDateString('en-IN')}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
