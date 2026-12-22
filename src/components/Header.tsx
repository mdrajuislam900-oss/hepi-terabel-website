import { Menu, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

interface HeaderProps {
  onDownloadClick: () => void;
  onAdminClick: () => void;
  onNavigateHome?: (sectionId?: string) => void;
}

const NAV_LINKS = [
  { label: 'Services', href: '#services', id: 'services' },
  { label: 'Why Us', href: '#why-us', id: 'why-us' },
  { label: 'How It Works', href: '#how-it-works', id: 'how-it-works' },
  { label: 'Distributors', href: '#distributor', id: 'distributor' },
];

export function Header({ onDownloadClick, onAdminClick, onNavigateHome }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (event: React.MouseEvent<HTMLAnchorElement>, sectionId?: string) => {
    if (!onNavigateHome) return;
    event.preventDefault();
    onNavigateHome(sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E5E5DF]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => handleNavClick(e)}
          className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight text-[#111111] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] rounded-md"
        >
          <img
            src="/logo.png"
            alt="Hepi Terabel logo"
            className="w-9 h-9 rounded-xl object-cover shrink-0"
          />
          Hepi Terabel
        </a>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={`/${link.href}`}
              onClick={(e) => handleNavClick(e, link.id)}
              className="text-sm font-medium text-neutral-700 hover:text-[#111111] transition-colors whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[2px] after:bg-[#FFD600] hover:after:w-full after:transition-all after:duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] rounded-sm"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Admin Login + Primary Action */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onAdminClick}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-[#F7F7F4] border border-[#111111]/20 hover:border-[#111111] text-[#111111] font-semibold text-sm transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            Admin Login
          </button>
          <button
            type="button"
            onClick={onDownloadClick}
            className="px-5 py-2.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.98] text-[#111111] font-semibold text-sm transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
          >
            Download App
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden w-11 h-11 rounded-xl flex items-center justify-center text-[#111111] hover:bg-[#F7F7F4] transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5E5DF] bg-white px-5 py-4 space-y-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={`/${link.href}`}
              onClick={(e) => {
                setMobileOpen(false);
                handleNavClick(e, link.id);
              }}
              className="block py-3 px-3 rounded-xl text-base font-medium text-[#111111] hover:bg-[#F7F7F4] transition-colors"
            >
              {link.label}
            </a>
          ))}
          <div className="pt-3 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onAdminClick();
              }}
              className="w-full py-3 px-5 rounded-xl bg-white border border-[#111111]/20 hover:bg-[#F7F7F4] text-[#111111] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Admin Login
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onDownloadClick();
              }}
              className="w-full py-3.5 px-5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] text-[#111111] font-bold text-sm transition-colors cursor-pointer"
            >
              Download Android App (APK)
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
