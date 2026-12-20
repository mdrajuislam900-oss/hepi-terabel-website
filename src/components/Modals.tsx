import { Download, ExternalLink, X } from 'lucide-react';
import { useEffect } from 'react';
import { APP_CONFIG } from '../config/appConfig';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

function ModalShell({ title, onClose, children, maxWidthClass = 'max-w-lg' }: ModalShellProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${maxWidthClass} max-h-[88vh] bg-white text-[#111111] rounded-3xl border border-[#E5E5DF] shadow-2xl flex flex-col overflow-hidden`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5DF]">
          <h3 className="font-display text-lg font-extrabold text-[#111111]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-600 hover:text-[#111111] hover:bg-[#F7F7F4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function DownloadApkModal({ onClose }: { onClose: () => void }) {
  const hasUrl = Boolean(APP_CONFIG.apkDownloadUrl.trim());

  return (
    <ModalShell title="Download Hepi Terabel (Android APK)" onClose={onClose}>
      <div className="space-y-5">
        <div className="flex items-start gap-4 p-4 rounded-2xl bg-[#FFF9D6] border border-[#FFD600]">
          <span className="w-11 h-11 rounded-xl bg-[#FFD600] text-[#111111] flex items-center justify-center shrink-0">
            <Download className="w-5 h-5" />
          </span>
          <div className="space-y-1">
            <p className="font-display text-sm font-bold text-[#111111]">Direct Android App Download</p>
            <p className="text-xs text-neutral-800 leading-relaxed">
              Tap the button below to download the latest Hepi Terabel APK directly to your Android phone.
            </p>
          </div>
        </div>

        <ol className="space-y-2.5 text-sm text-neutral-700 list-decimal list-inside">
          <li>Download the Hepi Terabel APK file on your Android device.</li>
          <li>Allow installation from your browser if prompted by Android.</li>
          <li>Open the app, enter your mobile number, and book your first ride.</li>
        </ol>

        {hasUrl ? (
          <a
            href={APP_CONFIG.apkDownloadUrl}
            download="hepi-terabel-latest.apk"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            Download APK Now
          </a>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3.5 px-5 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            Got it
          </button>
        )}
      </div>
    </ModalShell>
  );
}

export function PrivacyPolicyModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell title="Privacy Policy" onClose={onClose} maxWidthClass="max-w-2xl">
      <div className="space-y-4 text-sm text-neutral-700 leading-relaxed">
        <p className="text-xs text-neutral-500">Effective Date: 2026 · {APP_CONFIG.brandName}</p>
        <p>
          Hepi Terabel respects your privacy. This policy explains how we collect and protect information when you use our ride-hailing website, mobile app, or submit a distributor application.
        </p>
        <div className="space-y-1.5">
          <h4 className="font-display font-bold text-[#111111]">1. Distributor Application Data</h4>
          <p>
            When you apply to become a distributor, we collect your name, 10-digit mobile number, email address, city/area, and current business details strictly to evaluate and contact you about partnership opportunities.
          </p>
        </div>
        <div className="space-y-1.5">
          <h4 className="font-display font-bold text-[#111111]">2. Ride &amp; Location Information</h4>
          <p>
            In the Android app, GPS location is used solely to match you with nearby Bike, Auto, or Cab Captains, show live trip tracking, and calculate accurate upfront fares.
          </p>
        </div>
        <div className="space-y-1.5">
          <h4 className="font-display font-bold text-[#111111]">3. Data Security &amp; Access</h4>
          <p>
            Submitted distributor applications are stored securely with restricted access and are never sold or shared with third-party advertisers.
          </p>
        </div>
        <div className="space-y-1.5">
          <h4 className="font-display font-bold text-[#111111]">4. Contact</h4>
          <p>
            For privacy or data removal requests, email us at{' '}
            <a href={APP_CONFIG.supportEmailHref} className="font-semibold text-[#111111] underline underline-offset-2">
              {APP_CONFIG.supportEmail}
            </a>
            .
          </p>
        </div>
      </div>
    </ModalShell>
  );
}
