import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Pencil,
  Percent,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_FARE_SETTINGS,
  deleteManagedDistributor,
  type ManagedDistributorRecord,
  saveDefaultDistributorCommissionPercent,
  subscribeToManagedDistributors,
  toggleManagedDistributorActive,
  updateManagedDistributor,
} from '../../lib/adminRtdb';
import { AdminCopyButton, copyAdminText, formatINR } from './AdminShared';

interface DistributorsTabProps {
  copiedKey: string | null;
  onCopied: (id: string) => void;
  showToast: (kind: 'ok' | 'err', text: string) => void;
  onCreateNew: () => void;
}

type DistributorFilter = 'all' | 'active' | 'inactive';

function formatRate(rate: number): string {
  const clean = Number.isInteger(rate) ? String(rate) : String(Number(rate.toFixed(2)));
  return `${clean}%`;
}

function generateId(seed = ''): string {
  const digits = seed.replace(/\D/g, '').slice(-4);
  if (digits.length === 4) return `HT-D${digits}`;
  const random =
    typeof window !== 'undefined' && window.crypto?.getRandomValues
      ? 1000 + (window.crypto.getRandomValues(new Uint32Array(1))[0] % 9000)
      : Math.floor(1000 + Math.random() * 9000);
  return `HT-D${random}`;
}

function generatePassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const arr = new Uint32Array(8);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) arr[i] = Math.floor(Math.random() * 100000);
  }
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

function EditDistributorModal({
  item,
  defaultRate,
  onClose,
  onSaved,
}: {
  item: ManagedDistributorRecord;
  defaultRate: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [fullName, setFullName] = useState(item.fullName);
  const [phone, setPhone] = useState(item.phone);
  const [email, setEmail] = useState(item.email);
  const [city, setCity] = useState(item.city);
  const [district, setDistrict] = useState(item.district);
  const [isActive, setIsActive] = useState(item.isActive);
  const [commissionInput, setCommissionInput] = useState(
    item.commissionRate !== null ? String(item.commissionRate) : '',
  );
  const [distributorId, setDistributorId] = useState(item.distributorId);
  const [distributorPassword, setDistributorPassword] = useState(item.distributorPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState<'id' | 'pw' | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async (field: 'id' | 'pw', val: string) => {
    if (!val.trim()) return;
    const ok = await copyAdminText(val.trim());
    if (ok) {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanId = distributorId.trim();
    const cleanPw = distributorPassword.trim();
    if (cleanId.length < 3) {
      setErrorMsg('Distributor ID is required (at least 3 characters).');
      return;
    }
    if (cleanPw.length < 4) {
      setErrorMsg('Password is required (at least 4 characters).');
      return;
    }

    const trimmedRate = commissionInput.trim();
    let parsedRate: number | null = null;
    if (trimmedRate !== '') {
      const n = Number(trimmedRate);
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        setErrorMsg('Enter a valid commission rate between 0% and 100%, or leave blank for default.');
        return;
      }
      parsedRate = n;
    }

    setSaving(true);
    try {
      await updateManagedDistributor(item, {
        fullName,
        phone,
        email,
        city,
        district,
        distributorId: cleanId,
        distributorPassword: cleanPw,
        commissionRate: parsedRate,
        isActive,
      });
      onSaved(`Updated ${fullName.trim() || item.fullName} in Firebase RTDB.`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update distributor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${item.fullName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg max-h-[90vh] bg-white rounded-3xl border-2 border-[#111111] shadow-2xl flex flex-col overflow-hidden">
        <div className="bg-[#111111] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold truncate">Edit Distributor</h2>
            <p className="text-[11px] text-neutral-400 truncate tabular-nums">
              {item.distributorId || item.referenceId} · {item.fullName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs font-semibold"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Status Toggle */}
          <div className="rounded-2xl bg-[#F7F7F4] border border-[#E5E5DF] px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold text-[#111111]">Account Status</p>
              <p className="text-[11px] text-neutral-500">
                {isActive ? 'Distributor can log in and earn commissions.' : 'Distributor account is paused.'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label="Toggle distributor active status"
              onClick={() => setIsActive((v) => !v)}
              className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer shrink-0 ${
                isActive ? 'bg-emerald-600' : 'bg-neutral-300'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  isActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Profile Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="editDistName" className="block text-xs font-bold text-[#111111] mb-1">
                Full Name
              </label>
              <input
                id="editDistName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </div>
            <div>
              <label htmlFor="editDistPhone" className="block text-xs font-bold text-[#111111] mb-1">
                Mobile Number
              </label>
              <input
                id="editDistPhone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="editDistCity" className="block text-xs font-bold text-[#111111] mb-1">
                City / Town / Block
              </label>
              <input
                id="editDistCity"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </div>
            <div>
              <label htmlFor="editDistDistrict" className="block text-xs font-bold text-[#111111] mb-1">
                District
              </label>
              <input
                id="editDistDistrict"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="editDistEmail" className="block text-xs font-bold text-[#111111] mb-1">
              Email <span className="text-neutral-400 font-normal">(optional)</span>
            </label>
            <input
              id="editDistEmail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
          </div>

          {/* Commission Rate */}
          <div className="rounded-2xl bg-[#FFF9D6] border border-[#F0D64F] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="editDistCommission"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#111111]"
              >
                <Percent className="w-3.5 h-3.5" />
                Custom Commission Rate (%)
              </label>
              {commissionInput.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => setCommissionInput('')}
                  className="text-[11px] font-bold text-[#111111] underline underline-offset-2 cursor-pointer"
                >
                  Use Default ({formatRate(defaultRate)})
                </button>
              )}
            </div>
            <input
              id="editDistCommission"
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={commissionInput}
              onChange={(e) => setCommissionInput(e.target.value)}
              placeholder={`Leave blank for default (${formatRate(defaultRate)})`}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#111111]/20 text-sm font-extrabold text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
            <p className="text-[11px] text-neutral-600">
              {commissionInput.trim() !== ''
                ? `Displays as "${commissionInput.trim()}% (custom)" on this distributor card.`
                : `Uses global default commission rate (${formatRate(defaultRate)}).`}
            </p>
          </div>

          {/* Credentials */}
          <div className="rounded-2xl bg-[#F7F7F4] border border-[#E5E5DF] p-4 space-y-3">
            <p className="font-display text-xs font-extrabold text-[#111111] uppercase tracking-wide">
              Login Credentials
            </p>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="editDistCredId" className="text-xs font-bold text-[#111111]">
                  Distributor ID
                </label>
                <button
                  type="button"
                  onClick={() => setDistributorId(generateId(phone))}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#111111] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Generate ID
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="editDistCredId"
                  type="text"
                  value={distributorId}
                  onChange={(e) => setDistributorId(e.target.value)}
                  placeholder="HT-D1024"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-[#D9D9D2] text-sm font-extrabold text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
                />
                {distributorId.trim() && (
                  <button
                    type="button"
                    onClick={() => void handleCopy('id', distributorId)}
                    aria-label="Copy Distributor ID"
                    className="h-[38px] px-3 rounded-xl bg-white border border-[#D9D9D2] hover:bg-[#FFD600] text-[#111111] cursor-pointer"
                  >
                    {copiedField === 'id' ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="editDistCredPw" className="text-xs font-bold text-[#111111]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDistributorPassword(generatePassword());
                    setShowPassword(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#111111] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Generate PW
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id="editDistCredPw"
                    type={showPassword ? 'text' : 'password'}
                    value={distributorPassword}
                    onChange={(e) => setDistributorPassword(e.target.value)}
                    placeholder="Set or reset password"
                    className="w-full pl-3.5 pr-10 py-2 rounded-xl bg-white border border-[#D9D9D2] text-sm font-extrabold text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-[#111111] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {distributorPassword.trim() && (
                  <button
                    type="button"
                    onClick={() => void handleCopy('pw', distributorPassword)}
                    aria-label="Copy Password"
                    className="h-[38px] px-3 rounded-xl bg-white border border-[#D9D9D2] hover:bg-[#FFD600] text-[#111111] cursor-pointer"
                  >
                    {copiedField === 'pw' ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-[#111111] font-bold text-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 px-4 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] disabled:opacity-70 text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteDistributorModal({
  item,
  busy,
  onClose,
  onDeactivate,
  onDelete,
}: {
  item: ManagedDistributorRecord;
  busy: boolean;
  onClose: () => void;
  onDeactivate: () => void;
  onDelete: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Remove ${item.fullName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border-2 border-[#111111] shadow-2xl overflow-hidden">
        <div className="bg-[#111111] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </span>
            <h2 className="font-display text-base font-extrabold truncate">Remove or Deactivate</h2>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-[#111111]">
              {item.fullName}{' '}
              <span className="text-xs font-semibold text-neutral-500 tabular-nums">
                ({item.distributorId || item.referenceId})
              </span>
            </p>
            <p className="text-xs text-neutral-600 leading-relaxed">
              You can pause this distributor by setting them <strong>Inactive</strong> (keeps wallet and history), or permanently remove them from <code className="font-mono">/distributors</code> and <code className="font-mono">/distributor_status</code>.
            </p>
          </div>

          <div className="flex flex-col gap-2.5">
            {item.isActive && (
              <button
                type="button"
                disabled={busy}
                onClick={onDeactivate}
                className="w-full py-3 px-4 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] disabled:opacity-60 text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Deactivate Instead (Keep Record)
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Delete Permanently
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-neutral-100 hover:bg-neutral-200 disabled:opacity-60 text-[#111111] font-bold text-sm cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DistributorsTab({ copiedKey, onCopied, showToast, onCreateNew }: DistributorsTabProps) {
  const [items, setItems] = useState<ManagedDistributorRecord[]>([]);
  const [defaultCommissionRate, setDefaultCommissionRate] = useState(
    DEFAULT_FARE_SETTINGS.distributorCommissionPercent,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<DistributorFilter>('all');
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<ManagedDistributorRecord | null>(null);
  const [deletingItem, setDeletingItem] = useState<ManagedDistributorRecord | null>(null);
  const [editingDefaultRate, setEditingDefaultRate] = useState(false);
  const [defaultRateDraft, setDefaultRateDraft] = useState(
    String(DEFAULT_FARE_SETTINGS.distributorCommissionPercent),
  );
  const [savingDefaultRate, setSavingDefaultRate] = useState(false);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeToManagedDistributors(
      (list, defRate) => {
        setItems(list);
        setDefaultCommissionRate(defRate);
        setLoading(false);
        setError(null);
      },
      (msg) => {
        setError(msg);
        setLoading(false);
      },
    );
    return unsub;
  }, []);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const item of items) {
      if (item.isActive) active += 1;
      else inactive += 1;
    }
    return { all: items.length, active, inactive };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'active' && !item.isActive) return false;
      if (filter === 'inactive' && item.isActive) return false;
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.distributorId.toLowerCase().includes(q) ||
        item.referenceId.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  const handleToggleActive = async (item: ManagedDistributorRecord) => {
    const nextActive = !item.isActive;
    setBusyKey(item.key);
    try {
      await toggleManagedDistributorActive(item, nextActive);
      showToast('ok', `${item.fullName} marked as ${nextActive ? 'ACTIVE' : 'INACTIVE'}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not update status.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeactivateFromModal = async () => {
    if (!deletingItem) return;
    setBusyKey(deletingItem.key);
    try {
      await toggleManagedDistributorActive(deletingItem, false);
      showToast('ok', `${deletingItem.fullName} deactivated.`);
      setDeletingItem(null);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not deactivate distributor.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveDefaultRate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = Number(defaultRateDraft);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      showToast('err', 'Enter a valid default commission rate between 0% and 100%.');
      return;
    }
    setSavingDefaultRate(true);
    try {
      await saveDefaultDistributorCommissionPercent(parsed);
      setEditingDefaultRate(false);
      showToast('ok', `Global default distributor commission updated to ${formatRate(parsed)}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not update default commission.');
    } finally {
      setSavingDefaultRate(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    setBusyKey(deletingItem.key);
    try {
      await deleteManagedDistributor(deletingItem);
      showToast('ok', `${deletingItem.fullName} removed from active distributors.`);
      setDeletingItem(null);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not delete distributor.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Global Default Commission Sync Bar */}
      <div className="rounded-2xl bg-[#111111] text-white px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#FFD600] text-[#111111] flex items-center justify-center shrink-0">
            <Percent className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-white">
              Global Default Distributor Commission:{' '}
              <span className="text-[#FFD600] tabular-nums">{formatRate(defaultCommissionRate)}</span>
            </p>
            <p className="text-[11px] text-neutral-400 truncate">
              Synced live via <code className="font-mono text-neutral-300">/app_config/fares/distributorCommissionPercent</code>
            </p>
          </div>
        </div>

        {editingDefaultRate ? (
          <form onSubmit={handleSaveDefaultRate} className="flex items-center gap-2 shrink-0">
            <input
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={defaultRateDraft}
              onChange={(e) => setDefaultRateDraft(e.target.value)}
              aria-label="Global default distributor commission percent"
              className="w-20 px-3 py-1.5 rounded-xl bg-white text-[#111111] text-xs font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#FFD600]"
            />
            <button
              type="submit"
              disabled={savingDefaultRate}
              className="px-3 py-1.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] disabled:opacity-60 text-[#111111] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1"
            >
              {savingDefaultRate && <Loader2 className="w-3 h-3 animate-spin" />}
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingDefaultRate(false)}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDefaultRateDraft(String(defaultCommissionRate));
              setEditingDefaultRate(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] text-[#111111] text-xs font-extrabold shrink-0 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Default %
          </button>
        )}
      </div>

      {/* Toolbar: Filter Pills + Search + Add */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'active', label: `Active (${counts.active})` },
              { key: 'inactive', label: `Inactive (${counts.inactive})` },
            ] as { key: DistributorFilter; label: string }[]
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setFilter(pill.key)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer tabular-nums ${
                filter === pill.key
                  ? 'bg-[#FFD600] border-[#E5BE00] text-[#111111]'
                  : 'bg-white border-[#E5E5DF] text-neutral-700 hover:border-[#111111]/40'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative w-full sm:w-64 lg:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, phone, area..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E5DF] text-xs font-medium text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
          </div>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-neutral-800 text-[#FFD600] text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add / Create Distributor
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 flex items-center justify-center gap-3 text-sm text-neutral-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
          Loading active distributors...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 text-center space-y-2">
          <p className="font-display text-lg font-bold text-[#111111]">No distributors found</p>
          <p className="text-xs text-neutral-500">
            {items.length === 0
              ? 'Only approved distributors with both a Distributor ID and Password provisioned appear here.'
              : 'Try adjusting your status filter or search query.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const initial = (item.fullName.trim().charAt(0) || 'D').toUpperCase();
            const displayId = item.distributorId || item.referenceId || item.key;
            const isBusy = busyKey === item.key;
            const effectiveRate =
              item.commissionRate !== null ? item.commissionRate : defaultCommissionRate;
            const rateLabel =
              item.commissionRate !== null
                ? `${formatRate(effectiveRate)} (custom)`
                : `${formatRate(effectiveRate)} (default)`;
            const idCopyKey = `managed_dist_id_${item.key}`;
            const phoneCopyKey = `managed_dist_phone_${item.key}`;

            return (
              <article
                key={item.key}
                className={`rounded-2xl bg-white border p-4 sm:p-5 flex flex-col gap-3.5 transition-colors ${
                  item.isActive
                    ? 'border-[#E5E5DF] hover:border-[#111111]/35'
                    : 'border-[#E5E5DF] bg-neutral-50/70 opacity-90'
                }`}
              >
                {/* Top Row: Avatar + Name + ID Pill | Status Badge + Toggle Switch */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center font-display text-base font-extrabold shrink-0 select-none ${
                        item.isActive
                          ? 'bg-[#FFD600] text-[#111111]'
                          : 'bg-neutral-200 text-neutral-600'
                      }`}
                    >
                      {initial}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-display text-base font-extrabold text-[#111111] truncate leading-tight">
                        {item.fullName}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#111111] text-[#FFD600] text-[11px] font-bold tracking-wide tabular-nums">
                          <span>{displayId}</span>
                          <button
                            type="button"
                            onClick={() => {
                              void copyAdminText(displayId).then((ok) => {
                                if (ok) onCopied(idCopyKey);
                              });
                            }}
                            title="Copy Distributor ID"
                            aria-label={`Copy Distributor ID ${displayId}`}
                            className="hover:text-white transition-colors cursor-pointer"
                          >
                            {copiedKey === idCopyKey ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status Pill + Toggle Switch */}
                  <div className="flex items-center gap-2 shrink-0 pt-0.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide border ${
                        item.isActive
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          : 'bg-neutral-100 text-neutral-600 border-neutral-300'
                      }`}
                    >
                      {item.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.isActive}
                      aria-label={`Set ${item.fullName} ${item.isActive ? 'inactive' : 'active'}`}
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(item)}
                      className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer disabled:opacity-60 shrink-0 ${
                        item.isActive ? 'bg-emerald-600' : 'bg-neutral-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                          item.isActive ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Phone (tel: + copy) & Location Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    {item.phone ? (
                      <>
                        <a
                          href={`tel:${item.phone}`}
                          className="inline-flex items-center gap-1.5 font-bold text-[#111111] hover:text-emerald-700 hover:underline tabular-nums"
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0 text-neutral-500" />
                          {item.phone}
                        </a>
                        <AdminCopyButton
                          id={phoneCopyKey}
                          label="Phone Number"
                          value={item.phone}
                          copiedKey={copiedKey}
                          onCopied={onCopied}
                        />
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-neutral-400">
                        <Phone className="w-3.5 h-3.5 shrink-0" /> No phone number
                      </span>
                    )}
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-neutral-600 font-medium min-w-0">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-neutral-400" />
                    <span className="truncate">{item.location || 'Location not set'}</span>
                  </div>
                </div>

                {/* Highlighted Summary Bar */}
                <div className="rounded-xl bg-[#FFF9D6] border border-[#F0D64F] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-semibold text-neutral-600">Commission Rate</p>
                    <p className="font-display text-sm font-extrabold text-[#111111] tabular-nums">
                      {rateLabel}
                    </p>
                  </div>
                  <div className="space-y-0.5 sm:text-right">
                    <p className="text-[11px] font-semibold text-neutral-600">
                      Wallet · Total Earned
                    </p>
                    <p className="font-display text-sm font-extrabold text-[#111111] tabular-nums">
                      {formatINR(item.walletBalance)} · {formatINR(item.totalEarned)}
                    </p>
                  </div>
                </div>

                {/* Bottom Row: Team/Online Pills + Edit/Delete Icon Buttons */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F7F4] border border-[#E5E5DF] text-xs font-bold text-[#111111] tabular-nums">
                      <Users className="w-3.5 h-3.5 text-neutral-500" />
                      {item.teamCount} Team
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold tabular-nums ${
                        item.onlineCount > 0
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-[#F7F7F4] border-[#E5E5DF] text-neutral-600'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          item.onlineCount > 0 ? 'bg-emerald-500' : 'bg-neutral-400'
                        }`}
                      />
                      {item.onlineCount} Online
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingItem(item)}
                      title="Edit commission rate, status, or credentials"
                      aria-label={`Edit ${item.fullName}`}
                      className="w-9 h-9 rounded-xl bg-[#F7F7F4] hover:bg-[#FFD600] border border-[#E5E5DF] hover:border-[#E5BE00] text-[#111111] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeletingItem(item)}
                      title="Remove or deactivate distributor"
                      aria-label={`Delete ${item.fullName}`}
                      className="w-9 h-9 rounded-xl bg-red-50 hover:bg-red-600 border border-red-200 hover:border-red-600 text-red-700 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editingItem && (
        <EditDistributorModal
          item={editingItem}
          defaultRate={defaultCommissionRate}
          onClose={() => setEditingItem(null)}
          onSaved={(msg) => showToast('ok', msg)}
        />
      )}

      {deletingItem && (
        <DeleteDistributorModal
          item={deletingItem}
          busy={busyKey === deletingItem.key}
          onClose={() => {
            if (!busyKey) setDeletingItem(null);
          }}
          onDeactivate={() => void handleDeactivateFromModal()}
          onDelete={() => void handleDeleteConfirm()}
        />
      )}
    </div>
  );
}
