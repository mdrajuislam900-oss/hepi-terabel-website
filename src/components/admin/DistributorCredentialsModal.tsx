import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  UserPlus,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  type AdminDistributorRecord,
  createDistributorByAdmin,
  updateDistributorCredentials,
} from '../../lib/firebase';
import { copyAdminText } from './AdminShared';

interface DistributorCredentialsModalProps {
  mode: 'create' | 'edit';
  record?: AdminDistributorRecord | null;
  onClose: () => void;
  onSuccess: (
    message: string,
    saved?: { referenceId: string; distributorId: string; distributorPassword: string },
  ) => void;
}

function generateDistributorId(seed = ''): string {
  const digits = seed.replace(/\D/g, '').slice(-4);
  if (digits.length === 4) {
    return `HT-D${digits}`;
  }
  const random =
    typeof window !== 'undefined' && window.crypto?.getRandomValues
      ? 1000 + (window.crypto.getRandomValues(new Uint32Array(1))[0] % 9000)
      : Math.floor(1000 + Math.random() * 9000);
  return `HT-D${random}`;
}

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const arr = new Uint32Array(8);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) arr[i] = Math.floor(Math.random() * 100000);
  }
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export function DistributorCredentialsModal({
  mode,
  record,
  onClose,
  onSuccess,
}: DistributorCredentialsModalProps) {
  const isEdit = mode === 'edit' && Boolean(record);

  const [fullName, setFullName] = useState(isEdit ? record!.fullName : '');
  const [phone, setPhone] = useState(isEdit ? record!.phone : '');
  const [email, setEmail] = useState(isEdit ? record!.email : '');
  const [city, setCity] = useState(isEdit ? record!.city : '');
  const [district, setDistrict] = useState(isEdit ? record!.district : '');

  const [distributorId, setDistributorId] = useState(isEdit ? (record!.distributorId ?? '') : '');
  const [distributorPassword, setDistributorPassword] = useState(
    isEdit ? (record!.distributorPassword ?? '') : '',
  );
  const [showPassword, setShowPassword] = useState(!isEdit);
  const [copiedField, setCopiedField] = useState<'id' | 'pw' | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = async (field: 'id' | 'pw', value: string) => {
    if (!value.trim()) return;
    const ok = await copyAdminText(value.trim());
    if (ok) {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    const cleanId = distributorId.trim();
    const cleanPw = distributorPassword.trim();

    if (!isEdit) {
      if (fullName.trim().length < 2) {
        setErrorMsg('Please enter the distributor full name (at least 2 characters).');
        return;
      }
      if (!/^[0-9]{10}$/.test(phone.replace(/\D/g, ''))) {
        setErrorMsg('Please enter a valid 10-digit mobile number.');
        return;
      }
      if (email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
        setErrorMsg('Please enter a valid email address or leave it blank.');
        return;
      }
      if (city.trim().length < 2 || district.trim().length < 2) {
        setErrorMsg('Please enter both city/town and district.');
        return;
      }
    }

    if (cleanId.length < 3) {
      setErrorMsg('Distributor ID is required (at least 3 characters).');
      return;
    }
    if (cleanPw.length < 4) {
      setErrorMsg('Password is required (at least 4 characters).');
      return;
    }

    setSaving(true);
    try {
      if (isEdit && record) {
        await updateDistributorCredentials(record, cleanId, cleanPw);
        onSuccess(`Updated credentials for ${record.referenceId} (ID: ${cleanId}).`, {
          referenceId: record.referenceId,
          distributorId: cleanId,
          distributorPassword: cleanPw,
        });
      } else {
        const { referenceId } = await createDistributorByAdmin({
          fullName,
          phone,
          email,
          city,
          district,
          distributorId: cleanId,
          distributorPassword: cleanPw,
        });
        onSuccess(`Distributor created (${referenceId}) with ID ${cleanId}.`, {
          referenceId,
          distributorId: cleanId,
          distributorPassword: cleanPw,
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save distributor credentials.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Edit Distributor ID & Password' : 'Add / Create Distributor'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg max-h-[90vh] bg-white rounded-3xl border-2 border-[#111111] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#111111] text-white px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#FFD600] text-[#111111] flex items-center justify-center shrink-0">
              {isEdit ? <KeyRound className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold truncate">
                {isEdit ? 'Edit / Reset Distributor Credentials' : 'Add / Create Distributor'}
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                {isEdit && record
                  ? `${record.fullName} · ${record.referenceId}`
                  : 'Create an active distributor with login ID & password'}
              </p>
            </div>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs font-semibold"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!isEdit && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="newDistName" className="block text-xs font-bold text-[#111111] mb-1">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="newDistName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Arjun Mandal"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
                <div>
                  <label htmlFor="newDistPhone" className="block text-xs font-bold text-[#111111] mb-1">
                    Mobile Number (10 digits) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="newDistPhone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="newDistEmail" className="block text-xs font-bold text-[#111111] mb-1">
                  Email <span className="text-neutral-400 font-normal">(optional)</span>
                </label>
                <input
                  id="newDistEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="distributor@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="newDistCity" className="block text-xs font-bold text-[#111111] mb-1">
                    City / Town / Block <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="newDistCity"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Any city or block"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
                <div>
                  <label htmlFor="newDistDistrict" className="block text-xs font-bold text-[#111111] mb-1">
                    District <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="newDistDistrict"
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Any district in WB"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-medium text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Credentials Box */}
          <div className="rounded-2xl bg-[#FFF9D6] border border-[#FFD600] p-4 space-y-4">
            <p className="font-display text-xs font-extrabold text-[#111111] uppercase tracking-wide">
              Distributor Login Credentials
            </p>

            {/* Distributor ID */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="modalDistributorId" className="text-xs font-bold text-[#111111]">
                  Distributor ID <span className="text-red-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setDistributorId(generateDistributorId(isEdit ? '' : phone))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111111] hover:bg-neutral-800 text-[#FFD600] text-[11px] font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Generate ID
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="modalDistributorId"
                  type="text"
                  required
                  value={distributorId}
                  onChange={(e) => setDistributorId(e.target.value)}
                  placeholder="e.g., HT-D1024"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#111111]/20 text-sm font-extrabold text-[#111111] tracking-wide tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
                />
                {distributorId.trim() && (
                  <button
                    type="button"
                    onClick={() => void handleCopy('id', distributorId)}
                    aria-label="Copy Distributor ID"
                    className="h-[42px] px-3 rounded-xl bg-white border border-[#111111]/20 hover:bg-[#111111] hover:text-[#FFD600] text-[#111111] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedField === 'id' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="modalDistributorPassword" className="text-xs font-bold text-[#111111]">
                  Password <span className="text-red-600">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setDistributorPassword(generateStrongPassword());
                    setShowPassword(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111111] hover:bg-neutral-800 text-[#FFD600] text-[11px] font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Generate Password
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    id="modalDistributorPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={distributorPassword}
                    onChange={(e) => setDistributorPassword(e.target.value)}
                    placeholder="Enter or generate password"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-white border border-[#111111]/20 text-sm font-extrabold text-[#111111] tracking-wide focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-600 hover:text-[#111111] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {distributorPassword.trim() && (
                  <button
                    type="button"
                    onClick={() => void handleCopy('pw', distributorPassword)}
                    aria-label="Copy Password"
                    className="h-[42px] px-3 rounded-xl bg-white border border-[#111111]/20 hover:bg-[#111111] hover:text-[#FFD600] text-[#111111] text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {copiedField === 'pw' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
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
              {isEdit ? 'Save Credentials' : 'Create Distributor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
