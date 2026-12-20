import { Download, MapPinCheck, Smartphone, Star, Users } from 'lucide-react';
import type { LiveAppStats } from '../lib/firebase';
import { RatingsSection } from './RatingsSection';

interface HowItWorksSectionProps {
  onDownloadClick: () => void;
  liveStats: LiveAppStats;
}

const STEPS = [
  {
    number: '01',
    title: 'Download the App',
    description:
      'Get the lightweight Hepi Terabel Android APK and sign in with your mobile number in less than a minute.',
    icon: Download,
  },
  {
    number: '02',
    title: 'Book Your Ride',
    description:
      'Choose Bike, Auto, or Cab, drop your pickup and destination pins, and lock in your upfront fare immediately.',
    icon: Smartphone,
  },
  {
    number: '03',
    title: 'Reach Safely',
    description:
      'Track your verified Captain live on the map, enjoy a smooth ride to your stop, and pay easily by Cash or UPI.',
    icon: MapPinCheck,
  },
];

function formatNumber(value: number | null): string {
  return value === null ? '—' : value.toLocaleString('en-IN');
}

export function HowItWorksSection({ onDownloadClick, liveStats }: HowItWorksSectionProps) {
  const hasRating = liveStats.ratingAverage !== null;

  return (
    <section id="how-it-works" className="bg-[#111111] text-white py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#FFD600] mb-3">How It Works</p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.1] [text-wrap:balance]">
              Three simple steps to your next ride
            </h2>
          </div>
          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownloadClick}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.98] text-[#111111] font-bold text-sm transition-all duration-150 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Android App (APK)
            </button>
            {liveStats.downloads !== null && (
              <p className="text-xs font-medium text-neutral-400 tabular-nums">
                {liveStats.downloads.toLocaleString('en-IN')}{' '}
                {liveStats.downloads === 1 ? 'download' : 'downloads'}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="rounded-3xl bg-[#1A1A1A] border border-white/10 p-7 flex flex-col justify-between gap-8"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-3xl font-extrabold text-[#FFD600] tabular-nums">
                    {step.number}
                  </span>
                  <span className="w-11 h-11 rounded-2xl bg-white/10 text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </span>
                </div>

                <div className="space-y-6">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white mb-2.5">{step.title}</h3>
                    <p className="text-sm text-neutral-300 leading-relaxed">{step.description}</p>
                  </div>

                  {step.number === '01' && (
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-400">
                        <Download className="w-4 h-4 text-[#FFD600]" />
                        Total Downloads
                      </span>
                      <span
                        data-testid="live-downloads-count"
                        className="font-display text-2xl font-extrabold text-[#FFD600] tabular-nums"
                      >
                        {formatNumber(liveStats.downloads)}
                      </span>
                    </div>
                  )}

                  {step.number === '02' && (
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-400">
                        <Users className="w-4 h-4 text-[#FFD600]" />
                        Registered Riders
                      </span>
                      <span
                        data-testid="live-users-count"
                        className="font-display text-2xl font-extrabold text-[#FFD600] tabular-nums"
                      >
                        {formatNumber(liveStats.totalUsers)}
                      </span>
                    </div>
                  )}

                  {step.number === '03' && (
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-400">
                        <Star className="w-4 h-4 text-[#FFD600] fill-[#FFD600]" />
                        App Rating
                      </span>
                      {hasRating ? (
                        <div className="flex items-baseline gap-1.5 text-right">
                          <span
                            data-testid="live-rating-value"
                            className="font-display text-2xl font-extrabold text-[#FFD600] tabular-nums inline-flex items-center gap-1"
                          >
                            {liveStats.ratingAverage!.toFixed(1)}
                            <Star className="w-4 h-4 text-[#FFD600] fill-[#FFD600] -mt-0.5" />
                          </span>
                          {liveStats.ratingCount > 0 && (
                            <span className="text-xs font-medium text-neutral-400 tabular-nums">
                              ({liveStats.ratingCount.toLocaleString('en-IN')}{' '}
                              {liveStats.ratingCount === 1 ? 'review' : 'reviews'})
                            </span>
                          )}
                        </div>
                      ) : (
                        <a
                          href="#app-ratings"
                          data-testid="live-rating-empty"
                          className="text-xs font-semibold text-neutral-400 hover:text-[#FFD600] transition-colors"
                        >
                          No ratings yet · Rate
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <RatingsSection liveStats={liveStats} />
      </div>
    </section>
  );
}
