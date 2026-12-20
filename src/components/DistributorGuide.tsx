import { BadgeCheck, Copy, FileText, Info, MessageCircle, Search, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';

const DISTRIBUTOR_STEPS = [
  {
    number: '01',
    title: 'Submit Application',
    description:
      'Fill out the online Distributor form for your city, town, or block anywhere in West Bengal and submit it.',
    icon: FileText,
  },
  {
    number: '02',
    title: 'Save Your Reference Number',
    description:
      'After submitting, you will immediately get a unique Reference Number (e.g., HT-DIST-48291). Save or copy it safely.',
    icon: Copy,
  },
  {
    number: '03',
    title: 'Track Your Status',
    description:
      "Come back to the 'Track Application Status' tab and enter your Reference Number to check if your status is Pending or Approved.",
    icon: Search,
  },
  {
    number: '04',
    title: 'Upload KYC Documents',
    description:
      'Once your application is Approved, the upload section will unlock. Upload clear photos of your Aadhaar Card, PAN Card, and Voter ID Card — compressed automatically for fast submission.',
    icon: ShieldCheck,
  },
  {
    number: '05',
    title: 'Start Your Zone & Earn',
    description:
      'After our Admin team verifies your documents, your Distributor ID will be activated. Start onboarding Captains and earn commission on every completed ride!',
    icon: BadgeCheck,
  },
];

export function DistributorGuide() {
  return (
    <div className="mt-20 pt-16 border-t border-[#E5E5DF]">
      <div className="max-w-2xl mb-12">
        <p className="text-sm font-semibold text-neutral-600 mb-2">Step-by-Step Guide</p>
        <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111111] [text-wrap:balance]">
          How to Become a Distributor
        </h3>
        <p className="text-sm sm:text-base text-neutral-600 mt-2">
          Five clear steps from submitting your application to launching your zone across West Bengal.
        </p>
      </div>

      {/* Responsive Timeline / Grid */}
      <div className="relative">
        {/* Horizontal connecting rail on desktop */}
        <div
          className="hidden lg:block absolute top-11 left-10 right-10 h-[2px] bg-[#FFD600] pointer-events-none"
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 items-stretch">
          {DISTRIBUTOR_STEPS.map((step, index) => {
            const Icon = step.icon;
            const isFinal = index === DISTRIBUTOR_STEPS.length - 1;
            return (
              <article
                key={step.number}
                className={`relative flex flex-col gap-5 rounded-3xl p-6 border transition-all duration-150 ${
                  isFinal
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-[#F7F7F4] text-[#111111] border-[#E5E5DF] hover:border-[#111111]/35'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`relative z-10 w-10 h-10 rounded-xl font-display text-sm font-extrabold flex items-center justify-center tabular-nums shrink-0 ${
                      isFinal
                        ? 'bg-[#FFD600] text-[#111111]'
                        : 'bg-[#111111] text-[#FFD600]'
                    }`}
                  >
                    {step.number}
                  </span>
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isFinal
                        ? 'bg-white/10 text-[#FFD600]'
                        : 'bg-[#FFD600] text-[#111111]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                </div>

                <div className="space-y-2 flex-1">
                  <h4
                    className={`font-display text-base font-extrabold leading-snug ${
                      isFinal ? 'text-white' : 'text-[#111111]'
                    }`}
                  >
                    {step.title}
                  </h4>
                  <p
                    className={`text-xs sm:text-[13px] leading-relaxed ${
                      isFinal ? 'text-neutral-300' : 'text-neutral-700'
                    }`}
                  >
                    {step.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Helpful Note Callout */}
      <div className="mt-8 rounded-2xl bg-[#FFF9D6] border border-[#FFD600] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-8 h-8 rounded-lg bg-[#111111] text-[#FFD600] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
            <Info className="w-4 h-4" />
          </span>
          <p className="text-sm font-medium text-[#111111] leading-relaxed">
            <strong className="font-bold">Need help?</strong> Keep your Reference Number handy when checking your status or contacting support.
          </p>
        </div>

        <a
          href={APP_CONFIG.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <MessageCircle className="w-3.5 h-3.5 text-[#FFD600]" />
          WhatsApp Support
        </a>
      </div>
    </div>
  );
}
