import { ArrowUpRight, Bike, Car, IndianRupee, MapPin, Navigation, ShieldCheck, Wallet } from 'lucide-react';
import { useState } from 'react';

interface ServicesSectionProps {
  onDownloadClick: () => void;
}

interface RideCard {
  id: string;
  index: string;
  title: string;
  startingFare: string;
  meta: string;
  description: string;
  image: string;
  imageAlt: string;
  icon: typeof Bike;
  featured?: boolean;
}

const RIDE_CARDS: RideCard[] = [
  {
    id: 'bike',
    index: '01',
    title: 'Bike Taxi',
    startingFare: '₹29',
    meta: '1 Rider · Quickest through traffic',
    description:
      'Skip jams and reach college, office, or the railway station fast with trained local Captains and spare helmets provided.',
    image: '/src/assets/images/service_bike_taxi_1797774639711.jpg',
    imageAlt: 'Hepi Terabel bike taxi captain riding on a sunlit city street in a yellow helmet',
    icon: Bike,
    featured: true,
  },
  {
    id: 'auto',
    index: '02',
    title: 'Auto',
    startingFare: '₹60',
    meta: 'Up to 3 Riders · Doorstep pickup',
    description:
      'Everyday short trips across markets, schools, and neighborhoods with clear upfront fares before you hop in.',
    image: '/src/assets/images/service_auto_rickshaw_1797774642113.jpg',
    imageAlt: 'Modern yellow and black auto-rickshaw driving along a clean city avenue',
    icon: Navigation,
  },
  {
    id: 'cab',
    index: '03',
    title: 'Cab',
    startingFare: '₹115',
    meta: 'Up to 4 Riders · Comfort AC',
    description:
      'Spacious rides for family outings, inter-town travel, luggage, and late-evening pickups at honest local rates.',
    image: '/src/assets/images/service_cab_sedan_1797774640305.jpg',
    imageAlt: 'Modern black sedan cab driving along a bright urban boulevard',
    icon: Car,
  },
];

const BENEFITS = [
  {
    icon: IndianRupee,
    title: 'Low fares',
    description: 'Transparent, pocket-friendly pricing shown upfront with no surprise haggling.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Captains',
    description: 'Every driver is ID-checked and onboarded locally for safe, courteous daily trips.',
  },
  {
    icon: MapPin,
    title: 'Live GPS Tracking',
    description: 'Follow your route in real time and share trip status with family whenever you ride.',
  },
  {
    icon: Wallet,
    title: 'Cash & UPI payments',
    description: 'Pay smoothly at drop-off using cash or any UPI app — your choice every trip.',
  },
];

function RideCardImage({ card }: { card: RideCard }) {
  const [failed, setFailed] = useState(false);
  const Icon = card.icon;

  if (failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#111111] to-[#262626] flex flex-col items-center justify-center text-[#FFD600] p-6">
        <Icon className="w-12 h-12 mb-2" />
        <span className="font-display font-bold text-white text-lg">{card.title}</span>
      </div>
    );
  }

  return (
    <img
      src={card.image}
      alt={card.imageAlt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
    />
  );
}

export function ServicesSection({ onDownloadClick }: ServicesSectionProps) {
  return (
    <section id="services" className="bg-[#F7F7F4] border-t border-[#E5E5DF] py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-14">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-neutral-600 mb-3">Our Ride Options</p>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-[#111111] leading-[1.08] [text-wrap:balance]">
              One app for Bike, Auto &amp; Cab across your city
            </h2>
          </div>
          <button
            type="button"
            onClick={onDownloadClick}
            className="inline-flex items-center gap-2 self-start md:self-auto text-sm font-bold text-[#111111] hover:text-neutral-700 border-b-2 border-[#FFD600] pb-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Get the Android App
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        {/* Asymmetric Editorial Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {RIDE_CARDS.map((card, idx) => {
            const Icon = card.icon;
            const spanClass = idx === 0 ? 'lg:col-span-6' : 'lg:col-span-3';
            return (
              <article
                key={card.id}
                className={`${spanClass} group flex flex-col bg-white rounded-3xl border border-[#E5E5DF] overflow-hidden transition-all duration-200 hover:border-[#111111]/30`}
              >
                <div className={`relative w-full overflow-hidden bg-neutral-200 ${idx === 0 ? 'aspect-[4/3] lg:aspect-[16/10]' : 'aspect-[4/3]'}`}>
                  <RideCardImage card={card} />
                  <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/65 to-transparent pointer-events-none" />
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-white">
                    <span className="font-display text-xs font-bold tracking-wide opacity-95">
                      {card.index}. {card.title}
                    </span>
                    <span className="font-display text-sm font-extrabold bg-[#FFD600] text-[#111111] px-2.5 py-1 rounded-lg tabular-nums">
                      From {card.startingFare}
                    </span>
                  </div>
                </div>

                <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <h3 className="font-display text-xl font-bold text-[#111111]">{card.title}</h3>
                      <span className="w-9 h-9 rounded-xl bg-[#FFF9D6] text-[#111111] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 font-medium mb-3">{card.meta}</p>
                    <p className="text-sm text-neutral-700 leading-relaxed">{card.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={onDownloadClick}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-[#111111] hover:text-neutral-600 transition-colors self-start cursor-pointer"
                  >
                    Book in app
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Why Choose Hepi Terabel */}
        <div id="why-us" className="mt-20 pt-16 border-t border-[#E5E5DF]">
          <div className="max-w-xl mb-12">
            <p className="text-sm font-semibold text-neutral-600 mb-2">Why Choose Hepi Terabel</p>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111111] [text-wrap:balance]">
              Built for everyday commuters who value time and fair pricing
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {BENEFITS.map((benefit, idx) => {
              const Icon = benefit.icon;
              return (
                <div key={benefit.title} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-11 h-11 rounded-2xl bg-[#FFD600] text-[#111111] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="font-display text-xs font-bold text-neutral-400 tabular-nums">
                      0{idx + 1}
                    </span>
                  </div>
                  <h4 className="font-display text-lg font-bold text-[#111111]">{benefit.title}</h4>
                  <p className="text-sm text-neutral-600 leading-relaxed">{benefit.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
