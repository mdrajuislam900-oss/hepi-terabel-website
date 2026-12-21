import {
  AlertCircle,
  Ban,
  Bike,
  Car,
  CheckCircle2,
  Eye,
  FileImage,
  Loader2,
  Phone,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type AdminCaptainRecord,
  subscribeToAdminCaptains,
  updateCaptainStatus,
} from '../../lib/adminRtdb';
import { AdminCopyButton } from './AdminShared';

interface CaptainsTabProps {
  copiedKey: string | null;
  onCopied: (id: string) => void;
  showToast: (kind: 'ok' | 'err', text: string) => void;
  onPreviewDoc: (doc: { title: string; subtitle: string; src: string }) => void;
}

type CaptainFilter = 'all' | 'Pending' | 'Approved' | 'Rejected' | 'Blocked';

function statusBadge(status: AdminCaptainRecord['status']): string {
  if (status === 'Approved') return 'bg-emerald-600 text-white';
  if (status === 'Rejected') return 'bg-red-600 text-white';
  if (status === 'Blocked') return 'bg-[#111111] text-white';
  return 'bg-[#FFD600] text-[#111111]';
}

export function CaptainsTab({ copiedKey, onCopied, showToast, onPreviewDoc }: CaptainsTabProps) {
  const [captains, setCaptains] = useState<AdminCaptainRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<CaptainFilter>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeToAdminCaptains(
      (items) => {
        setCaptains(items);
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
    const map = { all: captains.length, Pending: 0, Approved: 0, Rejected: 0, Blocked: 0 };
    for (const c of captains) map[c.status] += 1;
    return map;
  }, [captains]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return captains.filter((c) => {
      if (filter !== 'all' && c.status !== filter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.vehicleType.toLowerCase().includes(q) ||
        c.vehicleNumber.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    });
  }, [captains, filter, search]);

  const handleAction = async (
    captain: AdminCaptainRecord,
    action: 'approve' | 'reject' | 'block' | 'unblock',
  ) => {
    setBusyId(captain.id);
    try {
      await updateCaptainStatus(captain.id, action);
      showToast('ok', `${captain.name} updated (${action}).`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to update captain.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'Pending', 'Approved', 'Rejected', 'Blocked'] as CaptainFilter[]).map((key) => (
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

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search captain, phone, vehicle..."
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
          Loading captains...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 text-center text-sm text-neutral-500">
          No captains found under /captains.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((captain) => {
            const busy = busyId === captain.id;
            const isBike = captain.vehicleType.toLowerCase().includes('bike');
            return (
              <article
                key={captain.id}
                className="rounded-3xl bg-white border border-[#E5E5DF] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E5E5DF]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-extrabold text-[#111111]">
                        {captain.name}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#F7F7F4] border border-[#E5E5DF] text-[11px] font-bold text-[#111111]">
                        {isBike ? <Bike className="w-3.5 h-3.5" /> : <Car className="w-3.5 h-3.5" />}
                        {captain.vehicleType}
                        {captain.vehicleNumber ? ` · ${captain.vehicleNumber}` : ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-600">
                      {captain.phone && (
                        <>
                          <span className="tabular-nums font-semibold text-[#111111]">{captain.phone}</span>
                          <a
                            href={`tel:${captain.phone}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#111111] text-[#FFD600] text-[11px] font-bold"
                          >
                            <Phone className="w-3 h-3" /> Call
                          </a>
                          <AdminCopyButton
                            id={`c_phone_${captain.id}`}
                            label="Phone"
                            value={captain.phone}
                            copiedKey={copiedKey}
                            onCopied={onCopied}
                          />
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-lg text-xs font-extrabold ${statusBadge(captain.status)}`}>
                      {captain.status}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-neutral-100 border border-neutral-300 text-neutral-700">
                      KYC: {captain.kycStatus}
                    </span>
                  </div>
                </div>

                {/* KYC Preview Strip */}
                {captain.docs.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                    {captain.docs.map((doc) => (
                      <button
                        key={doc.key}
                        type="button"
                        onClick={() =>
                          onPreviewDoc({
                            title: `${doc.label} — ${captain.name}`,
                            subtitle: captain.id,
                            src: doc.src,
                          })
                        }
                        className="group relative rounded-2xl overflow-hidden border border-[#E5E5DF] bg-[#F7F7F4] aspect-[4/3] cursor-pointer text-left"
                      >
                        <img src={doc.src} alt={doc.label} className="w-full h-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-[10px] font-bold text-white truncate">
                          {doc.label}
                        </span>
                        <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <Eye className="w-5 h-5" />
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500 inline-flex items-center gap-1.5">
                    <FileImage className="w-4 h-4" />
                    No KYC documents uploaded yet.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5E5DF]">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAction(captain, 'approve')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAction(captain, 'reject')}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAction(captain, captain.isBlocked ? 'unblock' : 'block')}
                    className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-neutral-800 text-[#FFD600] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {captain.isBlocked ? <UserCheck className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                    {captain.isBlocked ? 'Unblock' : 'Block'}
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
