import { Download, MapPinCheck, Smartphone } from 'lucide-react';

interface HowItWorksSectionProps {
  onDownloadClick: () => void;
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

export function HowItWorksSection({ onDownloadClick }: HowItWorksSectionProps) {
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
          <button
            type="button"
            onClick={onDownloadClick}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.98] text-[#111111] font-bold text-sm transition-all duration-150 whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Android App (APK)
          </button>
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
                <div>
                  <h3 className="font-display text-xl font-bold text-white mb-2.5">{step.title}</h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
