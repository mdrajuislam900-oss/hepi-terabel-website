/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ArrowDownRight, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { DistributorFormSection } from './components/DistributorFormSection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HowItWorksSection } from './components/HowItWorksSection';
import { PrivacyPolicyPage, TermsAndConditionsPage } from './components/LegalPages';
import { DownloadApkModal } from './components/Modals';
import { PhoneMockup } from './components/PhoneMockup';
import { ServicesSection } from './components/ServicesSection';
import { APP_CONFIG } from './config/appConfig';
import {
  incrementDownloadCount,
  type LiveAppStats,
  subscribeToLiveAppStats,
} from './lib/firebase';

type AppRoute = 'home' | 'admin' | 'privacy' | 'terms';

const DEFAULT_TITLE = 'Hepi Terabel — Fast, Affordable & Reliable Rides in Your City';

const INITIAL_LIVE_STATS: LiveAppStats = {
  downloads: null,
  totalUsers: null,
  ratingAverage: null,
  ratingCount: 0,
};

function resolveCurrentRoute(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const hash = window.location.hash.toLowerCase();

  if (hash === '#admin' || path === '/admin') return 'admin';
  if (path === '/privacy-policy' || hash === '#privacy-policy') return 'privacy';
  if (path === '/terms' || path === '/terms-and-conditions' || hash === '#terms') return 'terms';
  return 'home';
}

export default function App() {
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [route, setRoute] = useState<AppRoute>(resolveCurrentRoute);
  const [liveStats, setLiveStats] = useState<LiveAppStats>(INITIAL_LIVE_STATS);

  useEffect(() => {
    const unsubscribe = subscribeToLiveAppStats(setLiveStats);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const syncRoute = () => setRoute(resolveCurrentRoute());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  useEffect(() => {
    if (route === 'privacy') {
      document.title = `Privacy Policy — ${APP_CONFIG.brandName}`;
    } else if (route === 'terms') {
      document.title = `Terms & Conditions — ${APP_CONFIG.brandName}`;
    } else if (route === 'admin') {
      document.title = `Admin Panel — ${APP_CONFIG.brandName}`;
    } else {
      document.title = DEFAULT_TITLE;
    }
  }, [route]);

  const navigateHome = (sectionId?: string) => {
    const nextUrl = sectionId ? `/#${sectionId}` : '/';
    if (window.location.pathname !== '/' || window.location.hash !== (sectionId ? `#${sectionId}` : '')) {
      window.history.pushState({}, '', nextUrl);
    }
    setRoute('home');
    if (sectionId) {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openLegal = (page: 'privacy' | 'terms') => {
    const targetPath = page === 'privacy' ? '/privacy-policy' : '/terms';
    if (window.location.pathname !== targetPath || window.location.hash) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(page);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openAdmin = () => {
    window.location.hash = '#admin';
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const exitAdmin = () => {
    if (window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/admin') {
      window.history.pushState({}, '', '/');
    } else if (window.location.hash.toLowerCase() === '#admin') {
      window.history.pushState({}, '', window.location.pathname + window.location.search);
    }
    setRoute('home');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleDownloadClick = () => {
    void incrementDownloadCount();
    const directUrl = APP_CONFIG.apkDownloadUrl.trim();
    if (directUrl) {
      const link = document.createElement('a');
      link.href = directUrl;
      link.download = 'hepi-terabel-latest.apk';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    setDownloadModalOpen(true);
  };

  const scrollToDistributor = () => {
    const target = document.getElementById('distributor');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <AdminPanel liveStats={liveStats} onExit={exitAdmin} />
      </ErrorBoundary>
    );
  }

  if (route === 'privacy' || route === 'terms') {
    return (
      <ErrorBoundary>
        <div className="min-h-screen flex flex-col bg-[#F7F7F4] text-[#111111]">
          <Header
            onDownloadClick={handleDownloadClick}
            onAdminClick={openAdmin}
            onNavigateHome={navigateHome}
          />
          <main className="flex-1">
            {route === 'privacy' ? (
              <PrivacyPolicyPage
                onBackHome={() => navigateHome()}
                onNavigateLegal={openLegal}
              />
            ) : (
              <TermsAndConditionsPage
                onBackHome={() => navigateHome()}
                onNavigateLegal={openLegal}
              />
            )}
          </main>
          <Footer
            onDownloadClick={handleDownloadClick}
            onPrivacyClick={() => openLegal('privacy')}
            onTermsClick={() => openLegal('terms')}
            onAdminClick={openAdmin}
            onNavigateHome={navigateHome}
          />
          {downloadModalOpen && (
            <DownloadApkModal onClose={() => setDownloadModalOpen(false)} />
          )}
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div id="home" className="min-h-screen flex flex-col bg-white text-[#111111]">
        <Header
          onDownloadClick={handleDownloadClick}
          onAdminClick={openAdmin}
          onNavigateHome={navigateHome}
        />

        <main className="flex-1">
          {/* Hero Section */}
          <section className="relative bg-white overflow-hidden">
            <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-20 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">
                {/* Left Column: Proposition & CTAs */}
                <div className="lg:col-span-7 space-y-7">
                  <p className="text-sm font-semibold text-neutral-600">
                    {APP_CONFIG.brandName} · Bike, Auto &amp; Cab
                  </p>

                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-extrabold tracking-tight text-[#111111] leading-[1.05] [text-wrap:balance]">
                    Fast, Affordable &amp; Reliable Rides in Your City
                  </h1>

                  <p className="text-lg sm:text-xl text-neutral-600 leading-relaxed max-w-xl">
                    Book Bike Taxi, Auto, and Cab rides in seconds — with upfront fares, verified local Captains, live GPS tracking, and easy Cash or UPI payments.
                  </p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                    <button
                      type="button"
                      onClick={handleDownloadClick}
                      className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.98] text-[#111111] font-extrabold text-base transition-all duration-150 whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
                    >
                      <Download className="w-5 h-5 shrink-0" />
                      Download Android App (APK)
                    </button>

                    <button
                      type="button"
                      onClick={scrollToDistributor}
                      className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-white hover:bg-[#F7F7F4] active:scale-[0.98] text-[#111111] font-bold text-base border border-[#111111]/20 hover:border-[#111111] transition-all duration-150 whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
                    >
                      Become a Distributor
                      <ArrowDownRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-neutral-500 pt-2">
                    <span>Upfront low fares</span>
                    <span aria-hidden="true">·</span>
                    <span>Verified Captains</span>
                    <span aria-hidden="true">·</span>
                    <span>Across all of West Bengal</span>
                    {liveStats.downloads !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#111111] tabular-nums">
                          {liveStats.downloads.toLocaleString('en-IN')}{' '}
                          {liveStats.downloads === 1 ? 'download' : 'downloads'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Right Column: Interactive Ride Booking Phone Mockup */}
                <div className="lg:col-span-5 flex justify-center lg:justify-end">
                  <PhoneMockup />
                </div>
              </div>
            </div>
          </section>

          <ServicesSection onDownloadClick={handleDownloadClick} />
          <HowItWorksSection onDownloadClick={handleDownloadClick} liveStats={liveStats} />
          <DistributorFormSection />
        </main>

        <Footer
          onDownloadClick={handleDownloadClick}
          onPrivacyClick={() => openLegal('privacy')}
          onTermsClick={() => openLegal('terms')}
          onAdminClick={openAdmin}
          onNavigateHome={navigateHome}
        />

        {downloadModalOpen && (
          <DownloadApkModal onClose={() => setDownloadModalOpen(false)} />
        )}
      </div>
    </ErrorBoundary>
  );
}
