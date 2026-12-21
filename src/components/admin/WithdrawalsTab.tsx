import { AlertCircle, CheckCircle2, Loader2, Phone, Wallet, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type AdminWithdrawalRecord,
  subscribeToAdminWithdrawals,
  updateWithdrawalStatus,
} from '../../lib/adminRtdb';
import { AdminCopyButton, formatINR } from './AdminShared';

interface WithdrawalsTabProps {
  copiedKey: string | null;
  onCopied: (id: string) => void;
  showToast: (kind: 'ok' | 'err', text: string) => void;
}

type WithdrawalFilter = 'all' | 'Pending' | 'Approved' | 'Rejected';

function badgeStyle(status: AdminWithdrawalRecord['status']): string {
  if (status === 'Approved') return 'bg-emerald-600 text-white';
  if (status === 'Rejected') return 'bg-red-600 text-white';
  return 'bg-[#FFD600] text-[#111111]';
}

export function WithdrawalsTab({ copiedKey, onCopied, showToast }: WithdrawalsTabProps) {
  const [items, setItems] = useState<AdminWithdrawalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<WithdrawalFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToAdminWithdrawals(
      (list) => {
        setItems(list);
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

  const counts = useMemo(() => {
    const map = { all: items.length, Pending: 0, Approved: 0, Rejected: 0 };
    for (const w of items) map[w.status] += 1;
    return map;
  }, [items]);

  const filtered = useMemo(
    () => items.filter((w) => filter === 'all' || w.status === filter),
    [items, filter],
  );

  const handleDecision = async (record: AdminWithdrawalRecord, decision: 'approved' | 'rejected') => {
    setBusyId(record.id);
    try {
      await updateWithdrawalStatus(record.id, decision);
      showToast('ok', `Withdrawal ${formatINR(record.amount)} marked ${decision}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update withdrawal.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'Pending', 'Approved', 'Rejected'] as WithdrawalFilter[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer tabular-nums ${
              filter === key
                ? 'bg-[#FFD600] border-[#E5BE00] text-[#111111]'
                : 'bg-white border-[#E5E5DF] text-neutral-700 hover:border-[#111111]/40'
            }`}
          >
            {key === 'all' ? 'All' : key} ({counts[key]})
          </button>
        ))}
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
          Loading withdrawals...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 text-center text-sm text-neutral-500">
          No withdrawal requests found under /withdrawals.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const busy = busyId === item.id;
            return (
              <article key={item.id} className="rounded-2xl bg-white border border-[#E5E5DF] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-neutral-500">
                      {item.name} · {item.role}
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#111111] tabular-nums inline-flex items-center gap-1.5">
                      <Wallet className="w-5 h-5 text-neutral-700" />
                      {formatINR(item.amount)}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-lg text-xs font-extrabold ${badgeStyle(item.status)}`}>
                    {item.status}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  {item.phone && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7F4] px-3 py-2">
                      <span className="font-semibold text-[#111111] tabular-nums">{item.phone}</span>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`tel:${item.phone}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#111111] text-[#FFD600] text-[11px] font-bold"
                        >
                          <Phone className="w-3 h-3" /> Call
                        </a>
                        <AdminCopyButton
                          id={`w_phone_${item.id}`}
                          label="Phone"
                          value={item.phone}
                          copiedKey={copiedKey}
                          onCopied={onCopied}
                        />
                      </div>
                    </div>
                  )}
                  {item.upiId && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7F4] px-3 py-2">
                      <span className="font-medium text-neutral-700 truncate">UPI: {item.upiId}</span>
                      <AdminCopyButton
                        id={`w_upi_${item.id}`}
                        label="UPI ID"
                        value={item.upiId}
                        copiedKey={copiedKey}
                        onCopied={onCopied}
                      />
                    </div>
                  )}
                  {item.bankDetails && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F7F4] px-3 py-2">
                      <span className="font-medium text-neutral-700 truncate">Bank: {item.bankDetails}</span>
                      <AdminCopyButton
                        id={`w_bank_${item.id}`}
                        label="Bank details"
                        value={item.bankDetails}
                        copiedKey={copiedKey}
                        onCopied={onCopied}
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#E5E5DF]">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDecision(item, 'approved')}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDecision(item, 'rejected')}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
