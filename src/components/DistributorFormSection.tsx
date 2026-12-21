import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  KeyRound,
  Loader2,
  MapPin,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { APPLICATION_LIMITS } from '../config/appConfig';
import {
  DistributorApplicationInput,
  DistributorStatusResult,
  DuplicateApplicationError,
  NormalizedApplicationStatus,
  submitDistributorApplication,
  trackApplicationStatus,
  validateDistributorInput,
} from '../lib/firebase';
import { DistributorGuide } from './DistributorGuide';
import { KycUploadForm } from './KycUploadForm';

const INITIAL_FORM: DistributorApplicationInput = {
  fullName: '',
  mobileNumber: '',
  email: '',
  city: '',
  district: '',
  businessExperience: '',
};

const PARTNER_POINTS = [
  'Launch Bike, Auto & Cab supply in your town or block.',
  'Earn commission on every completed ride in your assigned zone.',
  'Receive onboarding kits, Captain training support, and local marketing help.',
];

type DistributorTab = 'apply' | 'track';

const STATUS_META: Record<
  NormalizedApplicationStatus,
  {
    badgeClass: string;
    cardBorderClass: string;
    icon: typeof Clock;
    message: string;
  }
> = {
  Pending: {
    badgeClass: 'bg-[#FFD600] text-[#111111] border-[#E5BE00]',
    cardBorderClass: 'border-[#FFD600]',
    icon: Clock,
    message: 'Our team is reviewing your application and will contact you shortly.',
  },
  Approved: {
    badgeClass: 'bg-emerald-600 text-white border-emerald-700',
    cardBorderClass: 'border-emerald-300',
    icon: CheckCircle2,
    message:
      'Congratulations! Your distributor application has been approved. Our team will reach out with onboarding details.',
  },
  Rejected: {
    badgeClass: 'bg-red-600 text-white border-red-700',
    cardBorderClass: 'border-red-300',
    icon: XCircle,
    message:
      'Thank you for applying. We could not approve your application for this area right now. Please contact support for details.',
  },
};

export function DistributorFormSection() {
  const [activeTab, setActiveTab] = useState<DistributorTab>('apply');

  // Application form state
  const [form, setForm] = useState<DistributorApplicationInput>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof DistributorApplicationInput, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [duplicatePhoneError, setDuplicatePhoneError] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  // Tracker state
  const [trackInput, setTrackInput] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackResult, setTrackResult] = useState<DistributorStatusResult | null>(null);
  const [copiedCred, setCopiedCred] = useState<'id' | 'pass' | null>(null);

  const handleChange = (field: keyof DistributorApplicationInput, value: string) => {
    const nextValue =
      field === 'mobileNumber'
        ? value.replace(/\D/g, '').slice(0, APPLICATION_LIMITS.mobileLength)
        : value;
    setForm((prev) => ({ ...prev, [field]: nextValue }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) setSubmitError(null);
    if (duplicatePhoneError) setDuplicatePhoneError(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setDuplicatePhoneError(false);

    const errors = validateDistributorInput(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const { referenceNumber } = await submitDistributorApplication(form);
      setSubmittedRef(referenceNumber);
      setTrackInput(referenceNumber);
      setCopied(false);
      setForm(INITIAL_FORM);
      setFieldErrors({});
    } catch (error) {
      if (error instanceof DuplicateApplicationError) {
        setDuplicatePhoneError(true);
        setSubmitError(error.message);
      } else {
        const reason = error instanceof Error ? error.message : String(error);
        console.error('Failed to submit distributor application:', error);
        setSubmitError(`Submission failed: ${reason}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const copyTextValue = async (text: string): Promise<boolean> => {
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
  };

  const handleCopyReference = async () => {
    if (!submittedRef) return;
    const ok = await copyTextValue(submittedRef);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 2500);
  };

  const handleCopyCredential = async (kind: 'id' | 'pass', value: string) => {
    const ok = await copyTextValue(value);
    if (ok) {
      setCopiedCred(kind);
      window.setTimeout(() => setCopiedCred(null), 2500);
    }
  };

  const handleTrackLookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTrackError(null);
    setTrackResult(null);

    const normalized = trackInput.trim().toUpperCase();
    if (!normalized || !APPLICATION_LIMITS.referenceNumberPattern.test(normalized)) {
      setTrackError('Invalid Reference Number. Please check and try again.');
      return;
    }

    setTracking(true);
    try {
      const result = await trackApplicationStatus(normalized);
      if (!result) {
        setTrackError('Invalid Reference Number. Please check and try again.');
      } else {
        setTrackResult(result);
      }
    } catch (error) {
      console.error('Failed to look up application status:', error);
      setTrackError('Unable to check status right now. Please try again shortly.');
    } finally {
      setTracking(false);
    }
  };

  const handleJumpToTracker = () => {
    if (submittedRef) {
      setTrackInput(submittedRef);
      setTrackError(null);
      setTrackResult(null);
    }
    setActiveTab('track');
  };

  return (
    <section id="distributor" className="bg-white py-20 sm:py-24 border-t border-[#E5E5DF]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
          {/* Left Column: Editorial Partner Intro */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div>
              <p className="text-sm font-semibold text-neutral-600 mb-3">Partner With Us</p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111111] leading-[1.08] mb-4 [text-wrap:balance]">
                Become a Hepi Terabel Distributor
              </h2>
              <p className="text-base text-neutral-600 leading-relaxed mb-6">
                Bring reliable local mobility across all of West Bengal. Build a steady ride-hailing network in your city, town, or block with full onboarding support from our team.
              </p>

              <ul className="space-y-3 text-sm text-neutral-800">
                {PARTNER_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#111111] fill-[#FFD600] shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative aspect-[4/3] w-full rounded-3xl overflow-hidden bg-[#111111]">
              {!imageFailed ? (
                <img
                  src="/src/assets/images/distributor_partner_1797774641813.jpg"
                  alt="Smiling regional business owner ready to partner with Hepi Terabel"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#FFD600] p-6">
                  <Users className="w-12 h-12 mb-2" />
                  <span className="font-display font-bold text-white text-lg">Hepi Terabel Partners</span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <p className="font-display text-sm font-bold">Regional Territory Partnerships</p>
                <p className="text-xs text-neutral-200">Now accepting applications across all of West Bengal</p>
              </div>
            </div>
          </div>

          {/* Right Column: Tabbed Application Form & Status Tracker */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="rounded-3xl bg-[#F7F7F4] border border-[#E5E5DF] p-6 sm:p-10 space-y-6">
              {/* Segmented Tabs */}
              <div
                role="tablist"
                aria-label="Distributor application options"
                className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#E5E5DF]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'apply'}
                  onClick={() => setActiveTab('apply')}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'apply'
                      ? 'bg-[#111111] text-[#FFD600]'
                      : 'text-neutral-700 hover:text-[#111111]'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  Apply Now
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'track'}
                  onClick={() => setActiveTab('track')}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === 'track'
                      ? 'bg-[#111111] text-[#FFD600]'
                      : 'text-neutral-700 hover:text-[#111111]'
                  }`}
                >
                  <Search className="w-4 h-4 shrink-0" />
                  Track Application Status
                </button>
              </div>

              {/* Tab 1: Apply Form / Confirmation Card */}
              {activeTab === 'apply' &&
                (submittedRef ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-3xl bg-[#111111] text-white p-7 sm:p-9 space-y-6 border-2 border-[#FFD600]"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-[#FFD600] text-[#111111] flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="font-display text-2xl font-extrabold text-white leading-tight">
                          Application submitted! Our team will contact you soon.
                        </h3>
                        <p className="text-sm text-neutral-300 leading-relaxed">
                          Save your unique Reference Number below to track your approval status anytime.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FFD600] text-[#111111] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold tracking-wide text-[#111111]/80 mb-1">
                          Your Reference Number
                        </p>
                        <p className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide tabular-nums select-all">
                          {submittedRef}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyReference()}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#111111] hover:bg-neutral-800 active:scale-[0.98] text-white font-bold text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-[#FFD600]" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleJumpToTracker}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-neutral-100 text-[#111111] font-bold text-sm transition-colors cursor-pointer"
                      >
                        <Search className="w-4 h-4" />
                        Track Status
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSubmittedRef(null);
                          setCopied(false);
                        }}
                        className="flex-1 inline-flex items-center justify-center px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-colors cursor-pointer"
                      >
                        Submit another application
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <div className="mb-1">
                      <h3 className="font-display text-xl font-bold text-[#111111]">
                        Distributor Application Form
                      </h3>
                      <p className="text-sm text-neutral-600 mt-1">
                        Fill in your details below to receive your unique tracking Reference Number.
                      </p>
                    </div>

                    {submitError && (
                      <div
                        role="alert"
                        className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm space-y-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                          <div className="space-y-1">
                            <p className="font-bold">{submitError}</p>
                            {duplicatePhoneError && (
                              <p className="text-xs text-red-800">
                                Use your Reference Number in the Track Application Status tab to check your approval status.
                              </p>
                            )}
                          </div>
                        </div>
                        {duplicatePhoneError && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('track');
                              setTrackError(null);
                            }}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#111111] hover:bg-neutral-800 text-[#FFD600] text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Search className="w-3.5 h-3.5" />
                            Track Application Status
                          </button>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label htmlFor="fullName" className="block text-sm font-semibold text-[#111111] mb-1.5">
                          Full Name <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="fullName"
                          name="fullName"
                          type="text"
                          required
                          autoComplete="name"
                          maxLength={APPLICATION_LIMITS.fullNameMax}
                          value={form.fullName}
                          onChange={(e) => handleChange('fullName', e.target.value)}
                          placeholder="e.g., Arjun Mandal"
                          aria-invalid={Boolean(fieldErrors.fullName)}
                          className={`w-full px-4 py-3 rounded-xl bg-white border text-sm text-[#111111] placeholder:text-neutral-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#111111] ${
                            fieldErrors.fullName ? 'border-red-500' : 'border-[#D9D9D2]'
                          }`}
                        />
                        {fieldErrors.fullName && (
                          <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.fullName}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="mobileNumber" className="block text-sm font-semibold text-[#111111] mb-1.5">
                          Mobile Number (10 digits) <span className="text-red-600">*</span>
                        </label>
                        <div className="flex">
                          <span className="inline-flex items-center px-3.5 rounded-l-xl bg-[#EAEAE2] border border-r-0 border-[#D9D9D2] text-sm font-semibold text-[#111111] tabular-nums">
                            +91
                          </span>
                          <input
                            id="mobileNumber"
                            name="mobileNumber"
                            type="tel"
                            inputMode="numeric"
                            required
                            autoComplete="tel-national"
                            maxLength={APPLICATION_LIMITS.mobileLength}
                            value={form.mobileNumber}
                            onChange={(e) => handleChange('mobileNumber', e.target.value)}
                            placeholder="9876543210"
                            aria-invalid={Boolean(fieldErrors.mobileNumber)}
                            className={`w-full px-4 py-3 rounded-r-xl bg-white border text-sm text-[#111111] placeholder:text-neutral-400 tabular-nums transition-colors focus:outline-none focus:ring-2 focus:ring-[#111111] ${
                              fieldErrors.mobileNumber ? 'border-red-500' : 'border-[#D9D9D2]'
                            }`}
                          />
                        </div>
                        {fieldErrors.mobileNumber && (
                          <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.mobileNumber}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label htmlFor="email" className="block text-sm font-semibold text-[#111111] mb-1.5">
                          Email Address <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="email"
                          name="email"
                          type="email"
                          required
                          autoComplete="email"
                          maxLength={APPLICATION_LIMITS.emailMax}
                          value={form.email}
                          onChange={(e) => handleChange('email', e.target.value)}
                          placeholder="you@example.com"
                          aria-invalid={Boolean(fieldErrors.email)}
                          className={`w-full px-4 py-3 rounded-xl bg-white border text-sm text-[#111111] placeholder:text-neutral-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#111111] ${
                            fieldErrors.email ? 'border-red-500' : 'border-[#D9D9D2]'
                          }`}
                        />
                        {fieldErrors.email && (
                          <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.email}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="district" className="block text-sm font-semibold text-[#111111] mb-1.5">
                          District <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="district"
                          name="district"
                          type="text"
                          required
                          maxLength={APPLICATION_LIMITS.districtMax}
                          value={form.district}
                          onChange={(e) => handleChange('district', e.target.value)}
                          placeholder="Any district in West Bengal"
                          aria-invalid={Boolean(fieldErrors.district)}
                          className={`w-full px-4 py-3 rounded-xl bg-white border text-sm text-[#111111] placeholder:text-neutral-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#111111] ${
                            fieldErrors.district ? 'border-red-500' : 'border-[#D9D9D2]'
                          }`}
                        />
                        {fieldErrors.district && (
                          <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.district}</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="city" className="block text-sm font-semibold text-[#111111] mb-1.5">
                        City / Town / Block <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="city"
                        name="city"
                        type="text"
                        required
                        maxLength={APPLICATION_LIMITS.cityMax}
                        value={form.city}
                        onChange={(e) => handleChange('city', e.target.value)}
                        placeholder="Any city, town, or block in West Bengal"
                        aria-invalid={Boolean(fieldErrors.city)}
                        className={`w-full px-4 py-3 rounded-xl bg-white border text-sm text-[#111111] placeholder:text-neutral-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#111111] ${
                          fieldErrors.city ? 'border-red-500' : 'border-[#D9D9D2]'
                        }`}
                      />
                      {fieldErrors.city && (
                        <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.city}</p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="businessExperience" className="block text-sm font-semibold text-[#111111]">
                          Current Business / Experience <span className="text-red-600">*</span>
                        </label>
                        <span className="text-xs text-neutral-500 tabular-nums">
                          {form.businessExperience.length}/{APPLICATION_LIMITS.businessExperienceMax}
                        </span>
                      </div>
                      <textarea
                        id="businessExperience"
                        name="businessExperience"
                        rows={4}
                        required
                        maxLength={APPLICATION_LIMITS.businessExperienceMax}
                        value={form.businessExperience}
                        onChange={(e) => handleChange('businessExperience', e.target.value)}
                        placeholder="Tell us about your current shop, fleet, local network, or distribution experience."
                        aria-invalid={Boolean(fieldErrors.businessExperience)}
                        className={`w-full px-4 py-3 rounded-xl bg-white border text-sm text-[#111111] placeholder:text-neutral-400 transition-colors resize-y focus:outline-none focus:ring-2 focus:ring-[#111111] ${
                          fieldErrors.businessExperience ? 'border-red-500' : 'border-[#D9D9D2]'
                        }`}
                      />
                      {fieldErrors.businessExperience && (
                        <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.businessExperience}</p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-4 px-6 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed text-[#111111] font-extrabold text-sm transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Submitting application...
                        </>
                      ) : (
                        'Submit Distributor Application'
                      )}
                    </button>

                    <p className="text-xs text-neutral-500 text-center">
                      Your phone number and email are kept strictly private and never shown publicly on the status tracker.
                    </p>
                  </form>
                ))}

              {/* Tab 2: Track Application Status */}
              {activeTab === 'track' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#111111]">
                      Track Application Status
                    </h3>
                    <p className="text-sm text-neutral-600 mt-1">
                      Enter your Reference Number (for example, <span className="font-semibold text-[#111111] tabular-nums">HT-DIST-48291</span>) to check your review status.
                    </p>
                  </div>

                  <form onSubmit={handleTrackLookup} noValidate className="flex flex-col sm:flex-row gap-3">
                    <div className="flex-1">
                      <label htmlFor="referenceNumberInput" className="sr-only">
                        Reference Number
                      </label>
                      <input
                        id="referenceNumberInput"
                        type="text"
                        value={trackInput}
                        onChange={(e) => {
                          setTrackInput(e.target.value.toUpperCase());
                          if (trackError) setTrackError(null);
                        }}
                        placeholder="HT-DIST-XXXXX"
                        maxLength={20}
                        className="w-full px-4 py-3.5 rounded-xl bg-white border border-[#D9D9D2] text-sm font-semibold text-[#111111] placeholder:text-neutral-400 tracking-wide tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={tracking}
                      className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.98] disabled:opacity-70 text-[#111111] font-extrabold text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
                    >
                      {tracking ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Checking...
                        </>
                      ) : (
                        <>
                          <Search className="w-4 h-4" />
                          Check Status
                        </>
                      )}
                    </button>
                  </form>

                  {trackError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm font-medium"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                      <span>{trackError}</span>
                    </div>
                  )}

                  {trackResult && (() => {
                    const meta = STATUS_META[trackResult.status];
                    const StatusIcon = meta.icon;
                    const isApproved = trackResult.status === 'Approved';
                    const hasCredentials = Boolean(
                      trackResult.distributorId && trackResult.distributorPassword,
                    );
                    const isActivated = trackResult.kycStatus === 'Verified' && hasCredentials;
                    return (
                      <div className="space-y-4">
                        <article
                          role="status"
                          aria-live="polite"
                          className={`rounded-2xl bg-white border-2 ${meta.cardBorderClass} p-6 space-y-5`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-neutral-500 tabular-nums">
                                {trackResult.referenceNumber}
                              </p>
                              <h4 className="font-display text-2xl font-extrabold text-[#111111]">
                                {trackResult.fullName}
                              </h4>
                              <p className="text-sm text-neutral-600 inline-flex items-center gap-1.5">
                                <MapPin className="w-4 h-4 text-[#111111] shrink-0" />
                                {trackResult.cityArea}
                              </p>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-sm font-extrabold ${meta.badgeClass}`}
                            >
                              <StatusIcon className="w-4 h-4 shrink-0" />
                              {trackResult.status}
                            </span>
                          </div>

                          {isApproved ? (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-950 font-medium leading-relaxed">
                              {meta.message}
                            </div>
                          ) : (
                            <p className="text-sm text-neutral-800 leading-relaxed pt-4 border-t border-[#E5E5DF]">
                              {meta.message}
                            </p>
                          )}

                          {trackResult.createdAt && (
                            <p className="text-xs text-neutral-500 tabular-nums">
                              Submitted on {trackResult.createdAt.toLocaleDateString()}
                            </p>
                          )}
                        </article>

                        {isApproved && isActivated && (
                          <div
                            role="status"
                            aria-live="polite"
                            className="rounded-2xl bg-emerald-700 text-white border-2 border-emerald-500 p-6 space-y-5"
                          >
                            <div className="flex items-start gap-3.5">
                              <span className="w-11 h-11 rounded-xl bg-white text-emerald-800 flex items-center justify-center shrink-0">
                                <KeyRound className="w-5 h-5" />
                              </span>
                              <div className="space-y-1">
                                <h5 className="font-display text-xl font-extrabold text-white">
                                  Account Activated!
                                </h5>
                                <p className="text-xs text-emerald-100 leading-relaxed">
                                  Please save your ID and Password safely. You can now log in to the Hepi Terabel app as a Distributor.
                                </p>
                              </div>
                            </div>

                            <div className="space-y-3">
                              <div className="rounded-xl bg-white text-[#111111] px-4 py-3.5 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold text-neutral-500">Distributor ID</p>
                                  <p className="font-display text-lg font-extrabold tracking-wide tabular-nums break-all">
                                    {trackResult.distributorId}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyCredential('id', trackResult.distributorId!)
                                  }
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] hover:bg-neutral-800 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {copiedCred === 'id' ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#FFD600]" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>

                              <div className="rounded-xl bg-white text-[#111111] px-4 py-3.5 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-[11px] font-bold text-neutral-500">Password</p>
                                  <p className="font-display text-lg font-extrabold tracking-wide tabular-nums break-all">
                                    {trackResult.distributorPassword}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyCredential('pass', trackResult.distributorPassword!)
                                  }
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] hover:bg-neutral-800 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {copiedCred === 'pass' ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#FFD600]" />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {isApproved && trackResult.kycStatus === 'Verified' && !hasCredentials && (
                          <div
                            role="status"
                            aria-live="polite"
                            className="rounded-2xl bg-emerald-600 text-white p-5 sm:p-6 flex items-start gap-3.5"
                          >
                            <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5 text-white" />
                            <div className="space-y-1">
                              <h5 className="font-display text-lg font-extrabold">
                                KYC Verified!
                              </h5>
                              <p className="text-xs text-emerald-50 leading-relaxed">
                                Your Distributor Login ID &amp; Password will appear right here once your account is activated by our team.
                              </p>
                            </div>
                          </div>
                        )}

                        {isApproved && trackResult.kycStatus === 'Submitted' && (
                          <div
                            role="status"
                            aria-live="polite"
                            className="rounded-2xl bg-sky-50 border-2 border-[#FFD600] text-[#111111] p-5 sm:p-6 flex items-start gap-3.5"
                          >
                            <span className="w-10 h-10 rounded-xl bg-[#FFD600] text-[#111111] flex items-center justify-center shrink-0">
                              <Clock className="w-5 h-5" />
                            </span>
                            <div className="space-y-1">
                              <h5 className="font-display text-base font-extrabold text-[#111111]">
                                Documents Uploaded Successfully!
                              </h5>
                              <p className="text-sm text-sky-950 leading-relaxed">
                                Our team is verifying your KYC. Once verified, your Distributor Login ID &amp; Password will appear right here.
                              </p>
                            </div>
                          </div>
                        )}

                        {isApproved && trackResult.kycStatus === 'Rejected' && (
                          <div className="space-y-4">
                            <div
                              role="alert"
                              className="rounded-2xl bg-red-50 border-2 border-red-300 text-red-950 p-5 sm:p-6 flex items-start gap-3.5"
                            >
                              <XCircle className="w-6 h-6 shrink-0 mt-0.5 text-red-700" />
                              <div className="space-y-1">
                                <h5 className="font-display text-base font-extrabold">
                                  KYC Documents Need Re-upload
                                </h5>
                                <p className="text-sm text-red-900 leading-relaxed">
                                  One or more uploaded documents were rejected by our team. Please check the reason(s) below and re-upload the corrected photo(s).
                                </p>
                              </div>
                            </div>

                            <KycUploadForm
                              referenceNumber={trackResult.referenceNumber}
                              kycReviews={trackResult.kycReviews}
                              isReupload
                              onSuccess={(updatedSlots) =>
                                setTrackResult((prev) => {
                                  if (!prev) return prev;
                                  const nextReviews = { ...prev.kycReviews };
                                  for (const slot of updatedSlots) {
                                    nextReviews[slot] = { status: 'pending', reason: '', updatedAt: new Date() };
                                  }
                                  return { ...prev, kycStatus: 'Submitted', kycReviews: nextReviews };
                                })
                              }
                            />
                          </div>
                        )}

                        {isApproved &&
                          (trackResult.kycStatus === null || trackResult.kycStatus === 'Pending') && (
                            <KycUploadForm
                              referenceNumber={trackResult.referenceNumber}
                              kycReviews={trackResult.kycReviews}
                              onSuccess={() =>
                                setTrackResult((prev) =>
                                  prev ? { ...prev, kycStatus: 'Submitted' } : prev,
                                )
                              }
                            />
                          )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>

        <DistributorGuide />
      </div>
    </section>
  );
}
