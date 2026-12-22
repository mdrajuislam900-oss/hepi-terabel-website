import { Mail, MessageCircle, Phone } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';

interface FooterProps {
  onDownloadClick: () => void;
  onPrivacyClick: () => void;
  onTermsClick: () => void;
  onAdminClick: () => void;
  onNavigateHome?: (sectionId?: string) => void;
}

export function Footer({
  onDownloadClick,
  onPrivacyClick,
  onTermsClick,
  onAdminClick,
  onNavigateHome,
}: FooterProps) {
  const handleHomeNav = (event: React.MouseEvent<HTMLAnchorElement>, sectionId?: string) => {
    if (!onNavigateHome) return;
    event.preventDefault();
    onNavigateHome(sectionId);
  };

  return (
    <footer className="bg-[#111111] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          {/* Brand */}
          <div className="md:col-span-5 space-y-4">
            <a
              href="/"
              onClick={(e) => handleHomeNav(e)}
              className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight text-white"
            >
              <img
                src="/logo.png"
                alt="Hepi Terabel logo"
                className="w-10 h-10 rounded-xl object-cover shrink-0 ring-1 ring-white/15"
              />
              {APP_CONFIG.brandName}
            </a>
            <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
              {APP_CONFIG.tagline}
            </p>
          </div>

          {/* Quick Links */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="font-display text-sm font-bold text-white">Quick Links</h4>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <a
                  href="/"
                  onClick={(e) => handleHomeNav(e)}
                  className="hover:text-[#FFD600] transition-colors"
                >
                  Home
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onDownloadClick}
                  className="hover:text-[#FFD600] transition-colors cursor-pointer"
                >
                  Download App
                </button>
              </li>
              <li>
                <a
                  href="/#distributor"
                  onClick={(e) => handleHomeNav(e, 'distributor')}
                  className="hover:text-[#FFD600] transition-colors"
                >
                  Become a Distributor
                </a>
              </li>
              <li>
                <a
                  href="/privacy-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    onPrivacyClick();
                  }}
                  className="hover:text-[#FFD600] transition-colors"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onTermsClick();
                  }}
                  className="hover:text-[#FFD600] transition-colors"
                >
                  Terms &amp; Conditions
                </a>
              </li>
            </ul>
          </div>

          {/* Support Contact */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="font-display text-sm font-bold text-white">Support &amp; Contact</h4>
            <ul className="space-y-3 text-sm text-neutral-300">
              <li>
                <a
                  href={APP_CONFIG.supportPhoneHref}
                  className="inline-flex items-center gap-2.5 hover:text-[#FFD600] transition-colors tabular-nums"
                >
                  <Phone className="w-4 h-4 text-[#FFD600] shrink-0" />
                  <span>{APP_CONFIG.supportPhone}</span>
                </a>
              </li>
              <li>
                <a
                  href={APP_CONFIG.supportEmailHref}
                  className="inline-flex items-center gap-2.5 hover:text-[#FFD600] transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#FFD600] shrink-0" />
                  <span>{APP_CONFIG.supportEmail}</span>
                </a>
              </li>
              <li>
                <a
                  href={APP_CONFIG.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 hover:text-[#FFD600] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#FFD600] shrink-0" />
                  <span>WhatsApp Support</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-400">
          <p>&copy; {new Date().getFullYear()} {APP_CONFIG.brandName}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="/privacy-policy"
              onClick={(e) => {
                e.preventDefault();
                onPrivacyClick();
              }}
              className="hover:text-[#FFD600] font-medium transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onTermsClick();
              }}
              className="hover:text-[#FFD600] font-medium transition-colors"
            >
              Terms &amp; Conditions
            </a>
            <button
              type="button"
              onClick={onAdminClick}
              className="text-neutral-400 hover:text-[#FFD600] font-semibold transition-colors cursor-pointer"
            >
              Admin Panel
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
