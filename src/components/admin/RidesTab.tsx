import { AlertCircle, Loader2, MapPin, Navigation, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { type AdminRideRecord, subscribeToAdminRides } from '../../lib/adminRtdb';
import { formatINR } from './AdminShared';

type RideFilter = 'all' | 'Active' | 'Completed' | 'Cancelled';

function rideBadge(status: AdminRideRecord['status']): string {
  if (status === 'Completed') return 'bg-emerald-600 text-white';
  if (status === 'Cancelled') return 'bg-red-600 text-white';
  return 'bg-[#FFD600] text-[#111111]';
}

export function RidesTab() {
  const [rides, setRides] = useState<AdminRideRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<RideFilter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const unsub = subscribeToAdminRides(
      (items) => {
        setRides(items);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      },
    );
    return unsub;
  }, []);

  const counts = useMemo(() => {
    const map = { all: rides.length, Active: 0, Completed: 0, Cancelled: 0 };
    for (const r of rides) map[r.status] += 1;
    return map;
  }, [rides]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rides.filter((r) => {
      if (filter !== 'all' && r.status !== filter) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.pickup.toLowerCase().includes(q) ||
        r.drop.toLowerCase().includes(q) ||
        r.riderName.toLowerCase().includes(q) ||
        r.captainName.toLowerCase().includes(q) ||
        r.paymentMode.toLowerCase().includes(q)
      );
    });
  }, [rides, filter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'Active', 'Completed', 'Cancelled'] as RideFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer tabular-nums ${
                filter === key
                  ? 'bg-[#FFD600] border-[#E5BE00] text-[#111111]'
                  : 'bg-white border-[#E5E5DF] text-neutral-700 hover:border-[#111111]/40'
              }`}
            >
              {key === 'all' ? 'All' : key} ({counts[key]})
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search pickup, drop, rider, captain..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E5DF] text-xs font-medium text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#111111]"
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 flex items-center justify-center gap-2.5 text-sm text-neutral-600">
          <Loader2 className="w-5 h-5 animate-spin" />
          Loading rides...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 text-center text-sm text-neutral-500">
          No rides found under /rides.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((ride) => (
            <article key={ride.id} className="rounded-2xl bg-white border border-[#E5E5DF] p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-neutral-500 tabular-nums">
                    {ride.id} · {ride.vehicleType}
                  </p>
                  <p className="font-display text-xl font-extrabold text-[#111111] tabular-nums">
                    {formatINR(ride.fare)}{' '}
                    <span className="text-xs font-bold text-neutral-500">({ride.paymentMode})</span>
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-lg text-xs font-extrabold ${rideBadge(ride.status)}`}>
                  {ride.status}
                </span>
              </div>

              <div className="space-y-2 text-xs text-neutral-700">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111111]">Pickup:</strong> {ride.pickup}
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <Navigation className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111111]">Drop:</strong> {ride.drop}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E5E5DF] text-[11px]">
                <div className="rounded-xl bg-[#F7F7F4] px-3 py-2">
                  <p className="text-neutral-500 font-semibold">Rider</p>
                  <p className="font-bold text-[#111111] truncate">{ride.riderName || '—'}</p>
                  {ride.riderPhone && <p className="text-neutral-600 tabular-nums">{ride.riderPhone}</p>}
                </div>
                <div className="rounded-xl bg-[#F7F7F4] px-3 py-2">
                  <p className="text-neutral-500 font-semibold">Captain</p>
                  <p className="font-bold text-[#111111] truncate">{ride.captainName || '—'}</p>
                  {ride.captainPhone && <p className="text-neutral-600 tabular-nums">{ride.captainPhone}</p>}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-neutral-500 tabular-nums">
                <span>{ride.distanceKm !== null ? `${ride.distanceKm.toFixed(1)} km` : ''}</span>
                <span>{ride.createdAt ? ride.createdAt.toLocaleString('en-IN') : ''}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
