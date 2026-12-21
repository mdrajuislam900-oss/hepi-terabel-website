import { Mail, MessageCircle, Phone } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';

interface FooterProps {
  onDownloadClick: () => void;
  onPrivacyClick: () => void;
  onAdminClick: () => void;
}

export function Footer({ onDownloadClick, onPrivacyClick, onAdminClick }: FooterProps) {
  return (
    <footer className="bg-[#111111] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          {/* Brand */}
          <div className="md:col-span-5 space-y-4">
            <a
              href="#home"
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
                <a href="#home" className="hover:text-[#FFD600] transition-colors">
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
                <a href="#distributor" className="hover:text-[#FFD600] transition-colors">
                  Become a Distributor
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onPrivacyClick}
                  className="hover:text-[#FFD600] transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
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

        <div className="pt-8 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
          <p>&copy; {new Date().getFullYear()} {APP_CONFIG.brandName}. All rights reserved.</p>
          <button
            type="button"
            onClick={onAdminClick}
            className="text-neutral-400 hover:text-[#FFD600] font-semibold transition-colors cursor-pointer"
          >
            Admin Panel
          </button>
        </div>
      </div>
    </footer>
  );
}
