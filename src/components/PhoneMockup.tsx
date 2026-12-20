import { ArrowLeftRight, Bike, Car, CheckCircle2, MapPin, Navigation, ShieldCheck, Wallet } from 'lucide-react';
import { useState } from 'react';

type RideId = 'bike' | 'auto' | 'cab';

interface RouteOption {
  id: string;
  pickup: string;
  drop: string;
  distanceKm: string;
  fares: Record<RideId, number>;
  etas: Record<RideId, string>;
}

const ROUTES: RouteOption[] = [
  {
    id: 'highway-junction',
    pickup: 'Central Bus Stand',
    drop: 'Railway Junction',
    distanceKm: '26.4 km',
    fares: { bike: 149, auto: 280, cab: 460 },
    etas: { bike: '2 min', auto: '4 min', cab: '6 min' },
  },
  {
    id: 'local-college',
    pickup: 'City Market More',
    drop: 'College Road',
    distanceKm: '4.2 km',
    fares: { bike: 29, auto: 60, cab: 115 },
    etas: { bike: '2 min', auto: '3 min', cab: '5 min' },
  },
];

const RIDES: { id: RideId; label: string; note: string; icon: typeof Bike; captain: string; plate: string }[] = [
  { id: 'bike', label: 'Bike', note: 'Fastest solo ride', icon: Bike, captain: 'Suman Roy', plate: 'WB 02 J 4821' },
  { id: 'auto', label: 'Auto', note: 'Up to 3 riders', icon: Navigation, captain: 'Raju Das', plate: 'WB 12 A 1940' },
  { id: 'cab', label: 'Cab', note: 'AC comfort sedan', icon: Car, captain: 'Imran Sk', plate: 'WB 24 T 7315' },
];

export function PhoneMockup() {
  const [selectedRide, setSelectedRide] = useState<RideId>('bike');
  const [routeIndex, setRouteIndex] = useState(1);
  const [booked, setBooked] = useState(false);

  const route = ROUTES[routeIndex];
  const ride = RIDES.find((r) => r.id === selectedRide) ?? RIDES[0];

  const handleToggleRoute = () => {
    setBooked(false);
    setRouteIndex((prev) => (prev === 0 ? 1 : 0));
  };

  const handleSelectRide = (id: RideId) => {
    setBooked(false);
    setSelectedRide(id);
  };

  return (
    <div className="relative mx-auto w-full max-w-[330px] select-none">
      {/* Bold yellow geometric backdrop plate */}
      <div
        className="absolute -inset-3 sm:-inset-4 rounded-[44px] bg-[#FFD600] -rotate-2 pointer-events-none"
        aria-hidden="true"
      />

      {/* Device Shell */}
      <div className="relative rounded-[38px] bg-[#111111] p-2.5 shadow-2xl shadow-black/25">
        {/* Screen */}
        <div className="rounded-[30px] bg-white overflow-hidden flex flex-col">
          {/* Top App Bar */}
          <div className="bg-[#FFD600] px-4 pt-3.5 pb-3 text-[#111111]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-tight opacity-90">
                <span className="tabular-nums">9:41</span>
              </div>
              <div className="w-16 h-4 rounded-full bg-[#111111]" aria-hidden="true" />
              <span className="text-[11px] font-bold">5G</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-display text-base font-extrabold tracking-tight">Hepi Terabel</span>
              <span className="text-[11px] font-semibold">Cash · UPI</span>
            </div>
          </div>

          {/* Vector City Route Map */}
          <div className="relative h-40 bg-[#F7F7F4] overflow-hidden border-b border-[#E5E5DF]">
            <svg
              viewBox="0 0 320 170"
              className="w-full h-full"
              aria-hidden="true"
            >
              {/* City blocks */}
              <rect x="0" y="0" width="320" height="170" fill="#F4F4EF" />
              <rect x="18" y="18" width="64" height="36" rx="4" fill="#EAEAE2" />
              <rect x="102" y="14" width="76" height="44" rx="4" fill="#EAEAE2" />
              <rect x="198" y="20" width="102" height="38" rx="4" fill="#EAEAE2" />
              <rect x="22" y="76" width="58" height="68" rx="4" fill="#EAEAE2" />
              <rect x="104" y="80" width="72" height="36" rx="4" fill="#EAEAE2" />
              <rect x="200" y="80" width="96" height="64" rx="4" fill="#EAEAE2" />
              <rect x="104" y="130" width="72" height="28" rx="4" fill="#EAEAE2" />

              {/* Roads */}
              <path d="M0 64 H320 M0 120 H320 M90 0 V170 M188 0 V170" stroke="#FFFFFF" strokeWidth="6" />
              <path d="M58 134 C82 96, 118 70, 152 68 S224 62, 256 36" fill="none" stroke="#111111" strokeWidth="4.5" strokeLinecap="round" strokeDasharray="7 6" />
              <path d="M58 134 C82 96, 118 70, 152 68 S224 62, 256 36" fill="none" stroke="#FFD600" strokeWidth="2.5" strokeLinecap="round" />

              {/* Pickup pin */}
              <circle cx="58" cy="134" r="10" fill="#111111" />
              <circle cx="58" cy="134" r="4" fill="#FFD600" />

              {/* Drop pin */}
              <circle cx="256" cy="36" r="11" fill="#FFD600" stroke="#111111" strokeWidth="2.5" />
              <circle cx="256" cy="36" r="3.5" fill="#111111" />

              {/* Moving vehicle indicator */}
              <g transform="translate(148, 62)">
                <rect x="-13" y="-10" width="26" height="20" rx="10" fill="#111111" />
                <circle cx="0" cy="0" r="4" fill="#FFD600" />
              </g>
            </svg>

            <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-semibold text-[#111111]">
              <span className="bg-white/95 px-2.5 py-1 rounded-lg border border-[#E5E5DF] tabular-nums">
                {route.distanceKm} · {route.etas[selectedRide]} away
              </span>
              <button
                type="button"
                onClick={handleToggleRoute}
                className="inline-flex items-center gap-1 bg-[#111111] text-white px-2.5 py-1 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
                title="Preview another route"
              >
                <ArrowLeftRight className="w-3 h-3" />
                Switch
              </button>
            </div>
          </div>

          {/* Ride Panel */}
          <div className="p-4 space-y-3.5 bg-white">
            {/* Pickup & Drop */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#F7F7F4] border border-[#E5E5DF]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#111111] shrink-0" />
                <span className="font-semibold text-[#111111] truncate">{route.pickup}</span>
              </div>
              <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#FFF9D6] border border-[#FFD600]/60">
                <MapPin className="w-3.5 h-3.5 text-[#111111] shrink-0" />
                <span className="font-semibold text-[#111111] truncate">{route.drop}</span>
              </div>
            </div>

            {!booked ? (
              <>
                {/* Ride Selector */}
                <div className="space-y-1.5" role="radiogroup" aria-label="Choose ride type">
                  {RIDES.map((item) => {
                    const Icon = item.icon;
                    const active = selectedRide === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleSelectRide(item.id)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all duration-150 cursor-pointer text-left ${
                          active
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-[#E5E5DF] hover:border-[#111111]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              active ? 'bg-[#FFD600] text-[#111111]' : 'bg-[#F7F7F4] text-[#111111]'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold leading-tight">{item.label}</p>
                            <p className={`text-[11px] truncate ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                              {item.note} · {route.etas[item.id]}
                            </p>
                          </div>
                        </div>
                        <span className="font-display text-sm font-extrabold tabular-nums shrink-0 pl-2">
                          ₹{route.fares[item.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Book Ride CTA */}
                <button
                  type="button"
                  onClick={() => setBooked(true)}
                  className="w-full py-3 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.98] text-[#111111] font-bold text-sm transition-all duration-150 cursor-pointer"
                >
                  Book {ride.label} · ₹{route.fares[selectedRide]}
                </button>
              </>
            ) : (
              <div className="rounded-2xl bg-[#111111] text-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#FFD600] shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white">Captain Matched</p>
                      <p className="text-[11px] text-neutral-300">{ride.label} arriving in {route.etas[selectedRide]}</p>
                    </div>
                  </div>
                  <span className="font-display text-xs font-extrabold text-[#111111] bg-[#FFD600] px-2 py-1 rounded-md tabular-nums">
                    PIN 4829
                  </span>
                </div>
                <div className="pt-2 border-t border-white/15 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-white">{ride.captain}</p>
                    <p className="text-[11px] text-neutral-400 tabular-nums">{ride.plate}</p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-neutral-300">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#FFD600]" />
                      Verified
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Wallet className="w-3.5 h-3.5 text-[#FFD600]" />
                      ₹{route.fares[selectedRide]}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setBooked(false)}
                  className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  Change ride
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
