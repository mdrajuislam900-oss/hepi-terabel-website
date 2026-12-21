import { AlertCircle, Bike, Car, Loader2, Percent, Save } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  DEFAULT_FARE_SETTINGS,
  type FareSettings,
  saveFareSettings,
  subscribeToFareSettings,
  type VehicleFareRate,
} from '../../lib/adminRtdb';

interface FaresTabProps {
  showToast: (kind: 'ok' | 'err', text: string) => void;
}

const VEHICLES: { key: 'bike' | 'auto' | 'cab'; label: string; icon: typeof Bike }[] = [
  { key: 'bike', label: 'Bike Taxi', icon: Bike },
  { key: 'auto', label: 'Auto Rickshaw', icon: Car },
  { key: 'cab', label: 'Cab Sedan', icon: Car },
];

export function FaresTab({ showToast }: FaresTabProps) {
  const [draft, setDraft] = useState<FareSettings>(DEFAULT_FARE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsub = subscribeToFareSettings(
      (settings) => {
        setDraft(settings);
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

  const updateVehicleField = (
    vehicle: 'bike' | 'auto' | 'cab',
    field: keyof VehicleFareRate,
    raw: string,
  ) => {
    const val = Math.max(0, Number(raw) || 0);
    setDraft((prev) => ({
      ...prev,
      [vehicle]: { ...prev[vehicle], [field]: val },
    }));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      await saveFareSettings({
        bike: draft.bike,
        auto: draft.auto,
        cab: draft.cab,
        captainCommissionPercent: draft.captainCommissionPercent,
        distributorCommissionPercent: draft.distributorCommissionPercent,
      });
      showToast('ok', 'Fare rates & commission saved to /app_config/fares.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to save fare settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl bg-white border border-[#E5E5DF] p-12 flex items-center justify-center gap-2.5 text-sm text-neutral-600">
        <Loader2 className="w-5 h-5 animate-spin" />
        Loading fare settings...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-extrabold text-[#111111]">
          Fare Rates &amp; Commission
        </h2>
        <p className="text-xs text-neutral-500">
          Synced live with <code className="font-mono font-bold">/app_config/fares</code>
        </p>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {VEHICLES.map(({ key, label, icon: Icon }) => (
          <div key={key} className="rounded-3xl bg-white border border-[#E5E5DF] p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#FFD600] text-[#111111] flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </span>
              <h3 className="font-display text-base font-extrabold text-[#111111]">{label}</h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { field: 'baseFare', label: 'Base Fare (₹)' },
                  { field: 'perKm', label: 'Per KM (₹)' },
                  { field: 'perMin', label: 'Per Min (₹)' },
                  { field: 'minFare', label: 'Min Fare (₹)' },
                ] as { field: keyof VehicleFareRate; label: string }[]
              ).map((input) => (
                <div key={input.field}>
                  <label className="block text-[11px] font-bold text-neutral-600 mb-1">
                    {input.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={draft[key][input.field]}
                    onChange={(e) => updateVehicleField(key, input.field, e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-bold text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-white border border-[#E5E5DF] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#111111] text-[#FFD600] flex items-center justify-center">
            <Percent className="w-4 h-4" />
          </span>
          <h3 className="font-display text-base font-extrabold text-[#111111]">
            Platform &amp; Distributor Commission (%)
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Captain Platform Commission (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={draft.captainCommissionPercent}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  captainCommissionPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-bold text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Default Distributor Commission (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={draft.distributorCommissionPercent}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  distributorCommissionPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#D9D9D2] text-sm font-bold text-[#111111] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
            <p className="text-[11px] text-neutral-500 mt-1">
              Stored at <code className="font-mono">/app_config/fares/distributorCommissionPercent</code> (default 2%).
            </p>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] disabled:opacity-70 text-[#111111] font-extrabold text-sm cursor-pointer"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Save Fare &amp; Commission Settings
      </button>
    </form>
  );
}
