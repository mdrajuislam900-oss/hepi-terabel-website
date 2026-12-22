import {
  AlertCircle,
  ArrowLeft,
  Bike,
  Briefcase,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileImage,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Percent,
  Phone,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Star,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import {
  type AdminDistributorRecord,
  type AppUpdateConfig,
  authenticateAdminWithRtdb,
  isVerifiedAdminUser,
  type KycDocSlot,
  type LiveAppStats,
  reviewSingleKycDocument,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeToAllDistributorApplications,
  subscribeToAppConfig,
  subscribeToAuthState,
  updateAppConfig,
  updateDistributorApplicationStatus,
  verifyAndActivateDistributor,
} from '../lib/firebase';
import { CaptainsTab } from './admin/CaptainsTab';
import { DistributorCredentialsModal } from './admin/DistributorCredentialsModal';
import { DistributorsTab } from './admin/DistributorsTab';
import { FaresTab } from './admin/FaresTab';
import { RatingsModerationTab } from './admin/RatingsModerationTab';
import { RidesTab } from './admin/RidesTab';
import { UsersTab } from './admin/UsersTab';
import { WithdrawalsTab } from './admin/WithdrawalsTab';

interface AdminPanelProps {
  liveStats: LiveAppStats;
  onExit: () => void;
}

type StatusFilter = 'all' | 'Pending' | 'Approved' | 'Rejected';
type AdminSectionTab =
  | 'applications'
  | 'distributors'
  | 'config'
  | 'users'
  | 'captains'
  | 'rides'
  | 'fares'
  | 'withdrawals'
  | 'ratings';

const ADMIN_TABS: { key: AdminSectionTab; label: string; icon: typeof Users }[] = [
  { key: 'applications', label: 'Applications', icon: FileImage },
  { key: 'distributors', label: 'Distributors', icon: Briefcase },
  { key: 'users', label: 'Users / Riders', icon: Users },
  { key: 'captains', label: 'Captains & KYC', icon: Bike },
  { key: 'rides', label: 'Rides', icon: Car },
  { key: 'fares', label: 'Fares & Comm.', icon: Percent },
  { key: 'withdrawals', label: 'Withdrawals', icon: Wallet },
  { key: 'ratings', label: 'Ratings', icon: Star },
  { key: 'config', label: 'App Updates', icon: Settings },
];

const KYC_SLOTS: { key: KycDocSlot; label: string }[] = [
  { key: 'aadhaar', label: 'Aadhaar Card' },
  { key: 'pan', label: 'PAN Card' },
  { key: 'voterId', label: 'Voter ID Card' },
];

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    return true;
  } catch {
    return false;
  }
}

function generateRandomId(refId: string): string {
  const digits = refId.replace(/\D/g, '').slice(-4) || String(Math.floor(1000 + Math.random() * 9000));
  return `HT-D${digits}`;
}

function generateRandomPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const arr = new Uint32Array(8);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) arr[i] = Math.floor(Math.random() * 100000);
  }
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

function statusBadgeStyle(status: AdminDistributorRecord['status']): string {
  if (status === 'Approved') return 'bg-emerald-600 text-white';
  if (status === 'Rejected') return 'bg-red-600 text-white';
  return 'bg-[#FFD600] text-[#111111]';
}

function kycBadgeStyle(status: AdminDistributorRecord['kycStatus']): string {
  if (status === 'Verified') return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  if (status === 'Submitted') return 'bg-sky-100 text-sky-900 border-sky-300';
  if (status === 'Rejected') return 'bg-red-100 text-red-900 border-red-300';
  return 'bg-neutral-100 text-neutral-700 border-neutral-300';
}

function CopyButton({
  value,
  label,
  copiedKey,
  id,
  onCopied,
}: {
  value: string;
  label: string;
  copiedKey: string | null;
  id: string;
  onCopied: (id: string) => void;
}) {
  const isCopied = copiedKey === id;
  return (
    <button
      type="button"
      onClick={() => {
        void copyToClipboard(value).then((ok) => {
          if (ok) onCopied(id);
        });
      }}
      title={`Copy ${label}`}
      aria-label={`Copy ${label}`}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-100 hover:bg-[#FFD600] text-neutral-700 hover:text-[#111111] text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
    >
      {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
      {isCopied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function AdminPanel({ liveStats, onExit }: AdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [isAuthed, setIsAuthed] = useState(false);
  const [adminDisplay, setAdminDisplay] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingInGoogle, setSigningInGoogle] = useState(false);
  const [signingInIdPass, setSigningInIdPass] = useState(false);

  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [activeTab, setActiveTab] = useState<AdminSectionTab>('applications');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [records, setRecords] = useState<AdminDistributorRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [recordsError, setRecordsError] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Per-record credential draft values
  const [credDrafts, setCredDrafts] = useState<Record<string, { id: string; password: string }>>({});
  // Per-doc rejection draft
  const [rejectDraft, setRejectDraft] = useState<{
    refId: string;
    slot: KycDocSlot;
    reason: string;
  } | null>(null);
  // Full-screen preview modal
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    subtitle: string;
    src: string;
  } | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);

  // Add / Edit Distributor Credentials modal & password visibility
  const [credModal, setCredModal] = useState<
    { mode: 'create' } | { mode: 'edit'; record: AdminDistributorRecord } | null
  >(null);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});
  const [revealedInlineInputs, setRevealedInlineInputs] = useState<Record<string, boolean>>({});
  const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({});

  // App config controls (/app_config)
  const [appConfig, setAppConfig] = useState<AppUpdateConfig>({
    latestVersionCode: 1,
    forceUpdate: false,
    updatedAt: null,
  });
  const [versionDraft, setVersionDraft] = useState('1');
  const [forceDraft, setForceDraft] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    const unsub = subscribeToAuthState((user) => {
      if (isVerifiedAdminUser(user)) {
        setIsAuthed(true);
        setAdminDisplay(user?.email ?? APP_CONFIG.adminEmail);
      } else {
        setIsAuthed((prev) => (prev && adminDisplay.startsWith('ID:') ? true : false));
      }
      setAuthReady(true);
    });
    return unsub;
  }, [adminDisplay]);

  useEffect(() => {
    if (!isAuthed) return;
    setLoadingRecords(true);
    const unsubApps = subscribeToAllDistributorApplications(
      (items) => {
        setRecords(items);
        setLoadingRecords(false);
        setRecordsError(null);
      },
      (err) => {
        setRecordsError(err);
        setLoadingRecords(false);
      },
    );
    const unsubCfg = subscribeToAppConfig((cfg) => {
      setAppConfig(cfg);
      setVersionDraft(String(cfg.latestVersionCode));
      setForceDraft(cfg.forceUpdate);
    });
    return () => {
      unsubApps();
      unsubCfg();
    };
  }, [isAuthed]);

  useEffect(() => {
    if (!previewDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewDoc(null);
        setPreviewZoom(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewDoc]);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setActionToast({ kind, text });
    window.setTimeout(() => {
      setActionToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const handleCopied = (id: string) => {
    setCopiedKey(id);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === id ? null : prev));
    }, 2000);
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setSigningInGoogle(true);
    try {
      const user = await signInAdminWithGoogle();
      setIsAuthed(true);
      setAdminDisplay(user.email ?? APP_CONFIG.adminEmail);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSigningInGoogle(false);
    }
  };

  const handleIdPasswordLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError(null);
    setSigningInIdPass(true);
    try {
      const result = await authenticateAdminWithRtdb(loginId, loginPassword);
      if (result.ok) {
        setIsAuthed(true);
        setAdminDisplay(`ID: ${result.adminId}`);
      } else {
        setAuthError(result.message);
      }
    } finally {
      setSigningInIdPass(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOutAdmin();
    } catch {
      // ignore if signed in via RTDB ID only
    }
    setIsAuthed(false);
    setAdminDisplay('');
    setRecords([]);
  };

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of records) {
      if (r.status === 'Approved') approved += 1;
      else if (r.status === 'Rejected') rejected += 1;
      else pending += 1;
    }
    return { all: records.length, pending, approved, rejected };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (filter !== 'all' && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.referenceId.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.district.toLowerCase().includes(q) ||
        r.cityArea.toLowerCase().includes(q)
      );
    });
  }, [records, filter, searchQuery]);

  const getCredDraft = (record: AdminDistributorRecord) =>
    credDrafts[record.referenceId] ?? {
      id: record.distributorId ?? '',
      password: record.distributorPassword ?? '',
    };

  const setCredField = (record: AdminDistributorRecord, field: 'id' | 'password', value: string) => {
    const existing = getCredDraft(record);
    setCredDrafts((prev) => ({
      ...prev,
      [record.referenceId]: { ...existing, [field]: value },
    }));
  };

  const handleApplicationStatus = async (
    record: AdminDistributorRecord,
    nextStatus: 'approved' | 'rejected',
  ) => {
    setBusyRef(record.referenceId);
    try {
      await updateDistributorApplicationStatus(record, nextStatus);
      const hasCreds = Boolean(record.distributorId?.trim() && record.distributorPassword?.trim());
      setRecords((prev) =>
        prev.map((item) =>
          item.referenceId === record.referenceId
            ? {
                ...item,
                status: nextStatus === 'approved' ? 'Approved' : 'Rejected',
                ...(nextStatus === 'rejected'
                  ? { distributorId: null, distributorPassword: null }
                  : {}),
              }
            : item,
        ),
      );
      if (nextStatus === 'approved' && hasCreds) {
        setExpandedDocs((prev) => ({ ...prev, [record.referenceId]: false }));
      }
      if (nextStatus === 'rejected') {
        showToast('ok', `${record.referenceId} rejected and removed from active Distributors.`);
      } else if (!hasCreds) {
        showToast(
          'ok',
          `${record.referenceId} approved. Issue Distributor ID & Password via Verify & Activate to show it in Distributors.`,
        );
      } else {
        showToast('ok', `${record.referenceId} approved and synced to active Distributors.`);
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyRef(null);
    }
  };

  const handleApproveDoc = async (record: AdminDistributorRecord, slot: KycDocSlot) => {
    setBusyRef(`${record.referenceId}_${slot}`);
    try {
      await reviewSingleKycDocument(record, slot, 'approved', '');
      showToast('ok', `${slot.toUpperCase()} document approved.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not approve document.');
    } finally {
      setBusyRef(null);
    }
  };

  const handleConfirmRejectDoc = async (record: AdminDistributorRecord, slot: KycDocSlot) => {
    const reason = rejectDraft?.reason.trim() ?? '';
    if (reason.length < 3) {
      showToast('err', 'Please enter a clear rejection reason for the applicant.');
      return;
    }
    setBusyRef(`${record.referenceId}_${slot}`);
    try {
      await reviewSingleKycDocument(record, slot, 'rejected', reason);
      setRejectDraft(null);
      showToast('ok', `${slot.toUpperCase()} rejected with reason. Applicant can re-upload.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not reject document.');
    } finally {
      setBusyRef(null);
    }
  };

  const handleVerifyAndActivate = async (record: AdminDistributorRecord) => {
    const draft = getCredDraft(record);
    const cleanId = draft.id.trim();
    const cleanPw = draft.password.trim();
    setBusyRef(record.referenceId);
    try {
      await verifyAndActivateDistributor(record, cleanId, cleanPw);
      setRecords((prev) =>
        prev.map((item) =>
          item.referenceId === record.referenceId
            ? {
                ...item,
                status: 'Approved',
                kycStatus: 'Verified',
                distributorId: cleanId,
                distributorPassword: cleanPw,
                rejectionReason: null,
              }
            : item,
        ),
      );
      setExpandedDocs((prev) => ({ ...prev, [record.referenceId]: false }));
      showToast('ok', `${record.referenceId} verified & activated with ID ${cleanId}.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not verify & activate account.');
    } finally {
      setBusyRef(null);
    }
  };

  const handleSaveAppConfig = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number(versionDraft);
    if (!Number.isFinite(parsed) || parsed < 1) {
      showToast('err', 'Enter a valid version code (1 or higher).');
      return;
    }
    setSavingConfig(true);
    try {
      await updateAppConfig({ latestVersionCode: parsed, forceUpdate: forceDraft });
      showToast('ok', 'App update settings saved to /app_config.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save app config.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleQuickToggleForceUpdate = async () => {
    const next = !forceDraft;
    setForceDraft(next);
    setSavingConfig(true);
    try {
      await updateAppConfig({
        latestVersionCode: Math.max(1, Number(versionDraft) || appConfig.latestVersionCode || 1),
        forceUpdate: next,
      });
      showToast('ok', `Force update turned ${next ? 'ON' : 'OFF'}.`);
    } catch (err) {
      setForceDraft(!next);
      showToast('err', err instanceof Error ? err.message : 'Failed to toggle force update.');
    } finally {
      setSavingConfig(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex items-center justify-center p-6">
        <div className="inline-flex items-center gap-3 text-sm text-neutral-300">
          <Loader2 className="w-5 h-5 animate-spin text-[#FFD600]" />
          Loading Admin Panel...
        </div>
      </div>
    );
  }

  if (!isAuthed) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex flex-col">
        <header className="border-b border-white/10 px-5 sm:px-8 py-4 flex items-center justify-between">
          <div className="inline-flex items-center gap-2.5 font-display text-lg font-extrabold">
            <img src="/logo.png" alt="Hepi Terabel logo" className="w-9 h-9 rounded-xl object-cover" />
            Hepi Terabel Admin
          </div>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Website
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-5">
          <div className="w-full max-w-md rounded-3xl bg-[#1A1A1A] border border-white/10 p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFD600]">
                <ShieldCheck className="w-4 h-4" />
                Authorized Admin Access
              </span>
              <h1 className="font-display text-2xl font-extrabold text-white">Sign in to Admin Panel</h1>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Manage distributor applications, review Base64 KYC documents, issue Distributor IDs, and control Android app updates.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleIdPasswordLogin} noValidate className="space-y-4">
              <div>
                <label htmlFor="adminLoginId" className="block text-xs font-semibold text-neutral-200 mb-1.5">
                  Admin ID or Email
                </label>
                <input
                  id="adminLoginId"
                  type="text"
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Enter your Admin ID or email"
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#FFD600]"
                />
              </div>

              <div>
                <label htmlFor="adminLoginPassword" className="block text-xs font-semibold text-neutral-200 mb-1.5">
                  Admin Password
                </label>
                <input
                  id="adminLoginPassword"
                  type="password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-4 py-3 rounded-xl bg-[#111111] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#FFD600]"
                />
              </div>

              <button
                type="submit"
                disabled={signingInIdPass}
                className="w-full py-3.5 px-5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] disabled:opacity-70 text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {signingInIdPass ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                Sign In with Admin ID &amp; Password
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-white/10" />
              <span className="px-3 text-[11px] font-semibold text-neutral-500">OR</span>
              <div className="flex-1 border-t border-white/10" />
            </div>

            <button
              type="button"
              disabled={signingInGoogle}
              onClick={() => void handleGoogleLogin()}
              className="w-full py-3.5 px-5 rounded-xl bg-white hover:bg-neutral-100 disabled:opacity-70 text-[#111111] font-bold text-sm inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              {signingInGoogle ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#111111]" />
              )}
              Sign In with Admin Google Account
            </button>

            {!APP_CONFIG.adminCredentialsRtdbPath && (
              <p className="text-[11px] text-neutral-400 leading-relaxed text-center">
                To link your Android app&apos;s Admin ID &amp; Password directly, provide the exact RTDB admin credentials path and field names.
              </p>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#111111] flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 bg-[#111111] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logo.png" alt="Hepi Terabel logo" className="w-9 h-9 rounded-xl object-cover shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold leading-tight truncate">
                Hepi Terabel Admin
              </p>
              <p className="text-[11px] text-neutral-400 truncate">{adminDisplay}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Website
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] text-[#111111] text-xs font-extrabold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {actionToast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-xs font-bold shadow-xl border flex items-center gap-2 ${
            actionToast.kind === 'ok'
              ? 'bg-[#111111] text-[#FFD600] border-[#FFD600]'
              : 'bg-red-700 text-white border-red-400'
          }`}
        >
          {actionToast.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{actionToast.text}</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Live KPI Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Total Apps', value: counts.all, icon: Users },
            { label: 'Pending', value: counts.pending, icon: Clock },
            { label: 'Approved', value: counts.approved, icon: CheckCircle2 },
            { label: 'Rejected', value: counts.rejected, icon: XCircle },
            { label: 'Downloads', value: liveStats.downloads ?? '—', icon: Download },
            { label: 'Riders', value: liveStats.totalUsers ?? '—', icon: Users },
            {
              label: 'Avg Rating',
              value: liveStats.ratingAverage !== null ? `${liveStats.ratingAverage.toFixed(1)} ★` : '—',
              icon: Star,
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl bg-white border border-[#E5E5DF] px-4 py-3.5 flex flex-col gap-1"
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-500">
                  <Icon className="w-3.5 h-3.5 text-[#111111]" />
                  {stat.label}
                </span>
                <span className="font-display text-xl font-extrabold text-[#111111] tabular-nums">
                  {stat.value}
                </span>
              </div>
            );
          })}
        </section>

        {/* Scrollable 8-Tab Navigation (Mobile & Desktop friendly) */}
        <nav
          aria-label="Admin management sections"
          className="overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          <div className="inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-[#E5E5DF] min-w-max">
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#111111] text-[#FFD600]'
                      : 'text-neutral-700 hover:bg-[#F7F7F4] hover:text-[#111111]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Tab 1: Applications & Base64 KYC Viewer */}
        {activeTab === 'applications' && (
          <div className="space-y-5">
            {/* Filters + Search + Add Distributor */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'all', label: `All (${counts.all})` },
                    { key: 'Pending', label: `Pending (${counts.pending})` },
                    { key: 'Approved', label: `Approved (${counts.approved})` },
                    { key: 'Rejected', label: `Rejected (${counts.rejected})` },
                  ] as { key: StatusFilter; label: string }[]
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFilter(item.key)}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer tabular-nums ${
                      filter === item.key
                        ? 'bg-[#FFD600] border-[#E5BE00] text-[#111111]'
                        : 'bg-white border-[#E5E5DF] text-neutral-700 hover:border-[#111111]/40'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative w-full sm:w-64 lg:w-72">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, phone, ref ID, district..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E5DF] text-xs font-medium text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCredModal({ mode: 'create' })}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-neutral-800 text-[#FFD600] text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Add / Create Distributor
                </button>
              </div>
            </div>

            {recordsError && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                <span>{recordsError}</span>
              </div>
            )}

            {loadingRecords ? (
              <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 flex items-center justify-center gap-3 text-sm text-neutral-600">
                <Loader2 className="w-5 h-5 animate-spin text-[#111111]" />
                Loading live distributor applications...
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 text-center space-y-1">
                <p className="font-display text-lg font-bold text-[#111111]">No applications found</p>
                <p className="text-xs text-neutral-500">
                  Try changing your filter or search query.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {filteredRecords.map((record) => {
                  const cred = getCredDraft(record);
                  const isBusy = busyRef === record.referenceId;
                  return (
                    <article
                      key={record.referenceId}
                      className="rounded-3xl bg-white border border-[#E5E5DF] p-5 sm:p-6 space-y-5"
                    >
                      {/* Header Row */}
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#E5E5DF]">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-xs font-extrabold tracking-wide text-neutral-500 tabular-nums">
                              {record.referenceId}
                            </span>
                            <CopyButton
                              id={`${record.referenceId}_ref`}
                              label="Reference ID"
                              value={record.referenceId}
                              copiedKey={copiedKey}
                              onCopied={handleCopied}
                            />
                          </div>
                          <h2 className="font-display text-xl font-extrabold text-[#111111]">
                            {record.fullName || 'Unnamed Applicant'}
                          </h2>
                          {record.createdAt && (
                            <p className="text-[11px] text-neutral-500 tabular-nums">
                              Applied on {record.createdAt.toLocaleString('en-IN')}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-3 py-1 rounded-lg text-xs font-extrabold ${statusBadgeStyle(
                              record.status,
                            )}`}
                          >
                            {record.status}
                          </span>
                          <span
                            className={`px-3 py-1 rounded-lg text-xs font-bold border ${kycBadgeStyle(
                              record.kycStatus,
                            )}`}
                          >
                            KYC: {record.kycStatus ?? 'Not Uploaded'}
                          </span>
                        </div>
                      </div>

                      {/* Contact Details with Copy + tel: */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="rounded-2xl bg-[#F7F7F4] border border-[#E5E5DF] p-3.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-neutral-500 inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> Mobile Number
                            </p>
                            <p className="text-sm font-bold text-[#111111] tabular-nums truncate">
                              {record.phone || '—'}
                            </p>
                          </div>
                          {record.phone && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={`tel:${record.phone}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111111] hover:bg-neutral-800 text-[#FFD600] text-[11px] font-bold transition-colors"
                              >
                                <Phone className="w-3 h-3" />
                                Call
                              </a>
                              <CopyButton
                                id={`${record.referenceId}_phone`}
                                label="Mobile"
                                value={record.phone}
                                copiedKey={copiedKey}
                                onCopied={handleCopied}
                              />
                            </div>
                          )}
                        </div>

                        <div className="rounded-2xl bg-[#F7F7F4] border border-[#E5E5DF] p-3.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-neutral-500 inline-flex items-center gap-1">
                              <Mail className="w-3 h-3" /> Email
                            </p>
                            <p className="text-xs font-bold text-[#111111] truncate">
                              {record.email || '—'}
                            </p>
                          </div>
                          {record.email && (
                            <CopyButton
                              id={`${record.referenceId}_email`}
                              label="Email"
                              value={record.email}
                              copiedKey={copiedKey}
                              onCopied={handleCopied}
                            />
                          )}
                        </div>

                        <div className="rounded-2xl bg-[#F7F7F4] border border-[#E5E5DF] p-3.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-neutral-500 inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> City / District / Area
                            </p>
                            <p className="text-xs font-bold text-[#111111] truncate">
                              {record.cityArea || '—'}
                            </p>
                          </div>
                          {record.cityArea && (
                            <CopyButton
                              id={`${record.referenceId}_area`}
                              label="Location"
                              value={record.cityArea}
                              copiedKey={copiedKey}
                              onCopied={handleCopied}
                            />
                          )}
                        </div>
                      </div>

                      {record.businessExperience && (
                        <div className="rounded-xl bg-[#F7F7F4] px-4 py-3 text-xs text-neutral-700 leading-relaxed">
                          <strong className="font-bold text-[#111111]">Experience:</strong>{' '}
                          {record.businessExperience}
                        </div>
                      )}

                      {/* Saved Distributor Login Credentials Strip */}
                      {(record.distributorId || record.distributorPassword) && (
                        <div className="rounded-2xl bg-[#111111] text-white border border-[#FFD600]/60 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-[#FFD600]">
                                  Distributor ID
                                </p>
                                <p className="font-display text-sm font-extrabold tabular-nums truncate">
                                  {record.distributorId || '—'}
                                </p>
                              </div>
                              {record.distributorId && (
                                <CopyButton
                                  id={`${record.referenceId}_distid`}
                                  label="Distributor ID"
                                  value={record.distributorId}
                                  copiedKey={copiedKey}
                                  onCopied={handleCopied}
                                />
                              )}
                            </div>

                            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wide text-[#FFD600]">
                                  Password
                                </p>
                                <p className="font-display text-sm font-extrabold tabular-nums truncate">
                                  {record.distributorPassword
                                    ? revealedPasswords[record.referenceId]
                                      ? record.distributorPassword
                                      : '••••••••'
                                    : '—'}
                                </p>
                              </div>
                              {record.distributorPassword && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRevealedPasswords((prev) => ({
                                        ...prev,
                                        [record.referenceId]: !prev[record.referenceId],
                                      }))
                                    }
                                    aria-label={
                                      revealedPasswords[record.referenceId]
                                        ? 'Hide password'
                                        : 'Show password'
                                    }
                                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                                  >
                                    {revealedPasswords[record.referenceId] ? (
                                      <EyeOff className="w-3.5 h-3.5" />
                                    ) : (
                                      <Eye className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <CopyButton
                                    id={`${record.referenceId}_distpw`}
                                    label="Password"
                                    value={record.distributorPassword}
                                    copiedKey={copiedKey}
                                    onCopied={handleCopied}
                                  />
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setCredModal({ mode: 'edit', record })}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] text-[#111111] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit / Reset ID &amp; Password
                          </button>
                        </div>
                      )}

                      {/* Base64 / URL KYC Viewer */}
                      {(() => {
                        const isApproved = record.status === 'Approved';
                        const hasSavedId = Boolean(record.distributorId?.trim());
                        const hasSavedPassword = Boolean(record.distributorPassword?.trim());
                        const credentialsComplete = hasSavedId && hasSavedPassword;
                        const docsAutoHidden = isApproved && credentialsComplete;
                        const isExpanded = Boolean(expandedDocs[record.referenceId]);
                        const showDocsGrid = !docsAutoHidden || isExpanded;

                        return (
                          <div className="space-y-3">
                            {docsAutoHidden ? (
                              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                                <span className="inline-flex items-center gap-2 text-xs font-extrabold text-emerald-900">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  Credentials Ready — Docs Hidden
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedDocs((prev) => ({
                                      ...prev,
                                      [record.referenceId]: !prev[record.referenceId],
                                    }))
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFD600] border border-emerald-300 hover:border-[#E5BE00] text-[#111111] text-[11px] font-extrabold transition-colors cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      Hide Docs
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      View Docs
                                    </>
                                  )}
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-display text-sm font-extrabold text-[#111111]">
                                  KYC Documents
                                </h3>
                                {isApproved && !credentialsComplete && (
                                  <span className="text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-full">
                                    Set Distributor ID &amp; Password to complete
                                  </span>
                                )}
                              </div>
                            )}

                            {showDocsGrid && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                {KYC_SLOTS.map(({ key, label }) => {
                            const src = record.documents[key];
                            const docReview = record.kycReviews[key];
                            const slotBusy = busyRef === `${record.referenceId}_${key}`;
                            const isRejectingThis =
                              rejectDraft?.refId === record.referenceId && rejectDraft.slot === key;

                            return (
                              <div
                                key={key}
                                className={`rounded-2xl border p-3.5 space-y-3 ${
                                  docReview?.status === 'rejected'
                                    ? 'border-red-300 bg-red-50/50'
                                    : docReview?.status === 'approved'
                                      ? 'border-emerald-300 bg-emerald-50/40'
                                      : 'border-[#E5E5DF] bg-[#F7F7F4]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold text-[#111111]">{label}</span>
                                  {docReview?.status === 'approved' && (
                                    <span className="text-[10px] font-extrabold text-emerald-700">
                                      Approved
                                    </span>
                                  )}
                                  {docReview?.status === 'rejected' && (
                                    <span className="text-[10px] font-extrabold text-red-700">
                                      Rejected
                                    </span>
                                  )}
                                </div>

                                {src ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setPreviewZoom(1);
                                        setPreviewDoc({
                                          title: `${label} — ${record.fullName}`,
                                          subtitle: record.referenceId,
                                          src,
                                        });
                                      }}
                                      className="group relative block w-full aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#E5E5DF] cursor-pointer"
                                    >
                                      {src.startsWith('data:application/pdf') ? (
                                        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-neutral-600">
                                          <FileImage className="w-7 h-7" />
                                          <span className="text-xs font-bold">PDF Document</span>
                                        </div>
                                      ) : (
                                        <img
                                          src={src}
                                          alt={`${label} of ${record.fullName}`}
                                          className="w-full h-full object-cover"
                                        />
                                      )}
                                      <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-bold">
                                        <Eye className="w-4 h-4" />
                                        Full Preview
                                      </span>
                                    </button>

                                    {docReview?.status === 'rejected' && docReview.reason && (
                                      <p className="text-[11px] text-red-900 bg-white border border-red-200 rounded-lg px-2.5 py-1.5">
                                        <strong>Reason:</strong> {docReview.reason}
                                      </p>
                                    )}

                                    {isRejectingThis ? (
                                      <div className="space-y-2">
                                        <input
                                          type="text"
                                          value={rejectDraft.reason}
                                          onChange={(e) =>
                                            setRejectDraft({ ...rejectDraft, reason: e.target.value })
                                          }
                                          placeholder="Reason (e.g., blurry photo, back side missing)"
                                          className="w-full px-3 py-2 rounded-lg bg-white border border-red-300 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                                        />
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            disabled={slotBusy}
                                            onClick={() => void handleConfirmRejectDoc(record, key)}
                                            className="flex-1 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                                          >
                                            Confirm Reject
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setRejectDraft(null)}
                                            className="px-3 py-1.5 rounded-lg bg-white border border-neutral-300 text-[11px] font-bold text-neutral-700 cursor-pointer"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={slotBusy}
                                          onClick={() => void handleApproveDoc(record, key)}
                                          className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                                        >
                                          Approve Doc
                                        </button>
                                        <button
                                          type="button"
                                          disabled={slotBusy}
                                          onClick={() =>
                                            setRejectDraft({
                                              refId: record.referenceId,
                                              slot: key,
                                              reason: docReview?.reason ?? '',
                                            })
                                          }
                                          className="flex-1 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                                        >
                                          Reject Doc
                                        </button>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <div className="aspect-[4/3] rounded-xl border border-dashed border-neutral-300 bg-white flex flex-col items-center justify-center text-neutral-400 text-[11px] font-medium gap-1">
                                    <FileImage className="w-5 h-5" />
                                    Not uploaded yet
                                  </div>
                                )}
                                </div>
                                );
                              })}
                            </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Approve / Reject + Distributor ID & Password Issuing */}
                      <div className="pt-4 border-t border-[#E5E5DF] grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                        <div className="lg:col-span-4 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApplicationStatus(record, 'approved')}
                            className="flex-1 min-w-[110px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApplicationStatus(record, 'rejected')}
                            className="flex-1 min-w-[110px] py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                            Reject
                          </button>
                        </div>

                        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                          <div className="sm:col-span-4">
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-bold text-neutral-600">
                                Distributor ID
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  setCredField(record, 'id', generateRandomId(record.referenceId))
                                }
                                className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#111111] hover:underline cursor-pointer"
                              >
                                <RefreshCw className="w-2.5 h-2.5" /> Gen ID
                              </button>
                            </div>
                            <input
                              type="text"
                              value={cred.id}
                              onChange={(e) => setCredField(record, 'id', e.target.value)}
                              placeholder="HT-D1024"
                              className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-xs font-bold text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <div className="flex items-center justify-between mb-1">
                              <label className="text-[11px] font-bold text-neutral-600">
                                Password
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setCredField(record, 'password', generateRandomPassword());
                                  setRevealedInlineInputs((prev) => ({
                                    ...prev,
                                    [record.referenceId]: true,
                                  }));
                                }}
                                className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#111111] hover:underline cursor-pointer"
                              >
                                <RefreshCw className="w-2.5 h-2.5" /> Gen PW
                              </button>
                            </div>
                            <div className="relative">
                              <input
                                type={revealedInlineInputs[record.referenceId] ? 'text' : 'password'}
                                value={cred.password}
                                onChange={(e) => setCredField(record, 'password', e.target.value)}
                                placeholder="Set password"
                                className="w-full pl-3 pr-9 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-xs font-bold text-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedInlineInputs((prev) => ({
                                    ...prev,
                                    [record.referenceId]: !prev[record.referenceId],
                                  }))
                                }
                                aria-label={
                                  revealedInlineInputs[record.referenceId]
                                    ? 'Hide password'
                                    : 'Show password'
                                }
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-[#111111] cursor-pointer"
                              >
                                {revealedInlineInputs[record.referenceId] ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div className="sm:col-span-4 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setCredModal({ mode: 'edit', record })}
                              title="Open Edit / Reset Credentials modal"
                              className="px-3 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-[#111111] text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleVerifyAndActivate(record)}
                              className="flex-1 py-2.5 px-3 rounded-xl bg-[#111111] hover:bg-neutral-800 disabled:opacity-60 text-[#FFD600] text-xs font-extrabold whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <KeyRound className="w-3.5 h-3.5" />
                              )}
                              Verify &amp; Activate
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Dedicated Tab: Active / Approved Distributors */}
        {activeTab === 'distributors' && (
          <DistributorsTab
            copiedKey={copiedKey}
            onCopied={handleCopied}
            showToast={showToast}
            onCreateNew={() => setCredModal({ mode: 'create' })}
          />
        )}

        {/* Tab 2: App Update Controls (/app_config) */}
        {activeTab === 'config' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveAppConfig}
              className="lg:col-span-7 rounded-3xl bg-white border border-[#E5E5DF] p-6 sm:p-8 space-y-6"
            >
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#111111]">
                  Android App Update Controls
                </h2>
                <p className="text-xs text-neutral-600 mt-1">
                  Updates sync live to <code className="font-mono font-bold">/app_config</code> in Firebase Realtime Database.
                </p>
              </div>

              <div>
                <label
                  htmlFor="latestVersionCode"
                  className="block text-sm font-bold text-[#111111] mb-1.5"
                >
                  Latest Version Code (<code className="font-mono text-xs">latest_version_code</code>)
                </label>
                <input
                  id="latestVersionCode"
                  type="number"
                  min={1}
                  step={1}
                  value={versionDraft}
                  onChange={(e) => setVersionDraft(e.target.value)}
                  className="w-full max-w-xs px-4 py-3 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-base font-extrabold text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
                />
                <p className="text-[11px] text-neutral-500 mt-1.5">
                  Current live value: <strong className="tabular-nums">{appConfig.latestVersionCode}</strong>
                </p>
              </div>

              <div className="rounded-2xl bg-[#F7F7F4] border border-[#E5E5DF] p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#111111]">
                    Force Update (<code className="font-mono text-xs">force_update</code>)
                  </p>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Require users on older versions to update immediately before continuing.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={forceDraft}
                  disabled={savingConfig}
                  onClick={() => void handleQuickToggleForceUpdate()}
                  className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer shrink-0 ${
                    forceDraft ? 'bg-[#111111]' : 'bg-neutral-300'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-6 h-6 rounded-full transition-transform ${
                      forceDraft ? 'translate-x-6 bg-[#FFD600]' : 'translate-x-0 bg-white'
                    }`}
                  />
                </button>
              </div>

              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] disabled:opacity-70 text-[#111111] font-extrabold text-sm cursor-pointer"
              >
                {savingConfig && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Update Settings
              </button>
            </form>

            <div className="lg:col-span-5 rounded-3xl bg-[#111111] text-white p-6 sm:p-8 space-y-5">
              <h3 className="font-display text-lg font-extrabold text-[#FFD600]">
                Live Website Telemetry
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs text-neutral-400">Downloads (/app_stats/downloads)</span>
                  <span className="font-display text-xl font-extrabold tabular-nums">
                    {liveStats.downloads ?? '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs text-neutral-400">Registered Riders (/users)</span>
                  <span className="font-display text-xl font-extrabold tabular-nums">
                    {liveStats.totalUsers ?? '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <span className="text-xs text-neutral-400">Average Rating (/app_stats/rating)</span>
                  <span className="font-display text-xl font-extrabold text-[#FFD600] tabular-nums">
                    {liveStats.ratingAverage !== null
                      ? `${liveStats.ratingAverage.toFixed(1)} ★ (${liveStats.ratingCount})`
                      : 'No ratings yet'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-400">Direct APK Link</span>
                  <a
                    href={APP_CONFIG.apkDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-[#FFD600] underline underline-offset-2"
                  >
                    Open Release
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Users / Riders */}
        {activeTab === 'users' && (
          <UsersTab copiedKey={copiedKey} onCopied={handleCopied} showToast={showToast} />
        )}

        {/* Tab 4: Captains & KYC */}
        {activeTab === 'captains' && (
          <CaptainsTab
            copiedKey={copiedKey}
            onCopied={handleCopied}
            showToast={showToast}
            onPreviewDoc={(doc) => {
              setPreviewZoom(1);
              setPreviewDoc(doc);
            }}
          />
        )}

        {/* Tab 5: Rides */}
        {activeTab === 'rides' && <RidesTab />}

        {/* Tab 6: Fare Rates & Commission */}
        {activeTab === 'fares' && <FaresTab showToast={showToast} />}

        {/* Tab 7: Withdrawals & Payments */}
        {activeTab === 'withdrawals' && (
          <WithdrawalsTab copiedKey={copiedKey} onCopied={handleCopied} showToast={showToast} />
        )}

        {/* Tab 8: Ratings & Comments Moderation */}
        {activeTab === 'ratings' && (
          <RatingsModerationTab liveStats={liveStats} showToast={showToast} />
        )}
      </main>

      {/* Add / Create & Edit / Reset Distributor Credentials Modal */}
      {credModal && (
        <DistributorCredentialsModal
          mode={credModal.mode}
          record={credModal.mode === 'edit' ? credModal.record : null}
          onClose={() => setCredModal(null)}
          onSuccess={(message, saved) => {
            if (saved) {
              setRecords((prev) =>
                prev.map((item) =>
                  item.referenceId === saved.referenceId
                    ? {
                        ...item,
                        distributorId: saved.distributorId,
                        distributorPassword: saved.distributorPassword,
                      }
                    : item,
                ),
              );
              setCredDrafts((prev) => ({
                ...prev,
                [saved.referenceId]: {
                  id: saved.distributorId,
                  password: saved.distributorPassword,
                },
              }));
              setExpandedDocs((prev) => ({ ...prev, [saved.referenceId]: false }));
            }
            showToast('ok', message);
          }}
        />
      )}

      {/* Full-Screen KYC Lightbox Preview Modal */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewDoc.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreviewDoc(null);
              setPreviewZoom(1);
            }
          }}
          className="fixed inset-0 z-50 bg-black/90 flex flex-col p-4 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 text-white">
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold truncate">{previewDoc.title}</p>
              <p className="text-xs text-neutral-400 tabular-nums">{previewDoc.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold tabular-nums w-12 text-center">
                {Math.round(previewZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <a
                href={previewDoc.src}
                download={`${previewDoc.subtitle}.jpg`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 h-9 rounded-xl bg-[#FFD600] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </a>
              <button
                type="button"
                onClick={() => {
                  setPreviewDoc(null);
                  setPreviewZoom(1);
                }}
                aria-label="Close preview"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto flex items-center justify-center rounded-2xl bg-black/40 p-4">
            {previewDoc.src.startsWith('data:application/pdf') ? (
              <iframe
                src={previewDoc.src}
                title={previewDoc.title}
                className="w-full h-full min-h-[70vh] rounded-xl bg-white"
              />
            ) : (
              <img
                src={previewDoc.src}
                alt={previewDoc.title}
                style={{ transform: `scale(${previewZoom})`, transformOrigin: 'center center' }}
                className="max-w-full max-h-[80vh] object-contain rounded-lg transition-transform duration-150"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
