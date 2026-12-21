import {
  get as rtdbGet,
  limitToLast,
  onValue,
  query as rtdbQuery,
  ref as dbRef,
  remove as rtdbRemove,
  serverTimestamp as rtdbServerTimestamp,
  set as rtdbSet,
  update as rtdbUpdate,
} from 'firebase/database';
import {
  APP_CONFIG_PATH,
  APP_RATING_PATH,
  RATINGS_COLLECTION,
  resolveKycImageSrc,
  rtdb,
  USERS_COLLECTION,
} from './firebase';

export const CAPTAINS_COLLECTION = 'captains';
export const RIDES_COLLECTION = 'rides';
export const FARES_PATH = `${APP_CONFIG_PATH}/fares`;
export const WITHDRAWALS_COLLECTION = 'withdrawals';

function parseTs(raw: unknown): Date | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof raw === 'string' && raw.trim()) {
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function toNum(raw: unknown, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function formatErr(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const msg = error instanceof Error ? error.message : String(error);
  return code ? `[${code}] ${msg}` : msg;
}

function extractAddressText(raw: unknown): string {
  if (typeof raw === 'string') return raw.trim();
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return String(obj.address ?? obj.name ?? obj.label ?? obj.text ?? '').trim();
  }
  return '';
}

// ---------- USERS / RIDERS ----------
export interface AdminUserRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  walletBalance: number;
  status: 'Active' | 'Blocked';
  isBlocked: boolean;
  createdAt: Date | null;
}

export function subscribeToAdminUsers(
  onChange: (items: AdminUserRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  return onValue(
    dbRef(rtdb, USERS_COLLECTION),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange([]);
        return;
      }
      const raw = snapshot.val() as Record<string, unknown>;
      const list: AdminUserRecord[] = [];
      for (const [id, entry] of Object.entries(raw)) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const rawStatus = String(obj.status ?? '').trim().toLowerCase();
        const isBlocked = Boolean(obj.blocked || obj.isBlocked || rawStatus === 'blocked' || rawStatus === 'suspended');
        list.push({
          id,
          name: String(obj.name ?? obj.fullName ?? obj.displayName ?? obj.userName ?? 'Rider').trim() || 'Rider',
          phone: String(obj.phone ?? obj.mobile ?? obj.mobileNumber ?? obj.phoneNumber ?? '').trim(),
          email: String(obj.email ?? '').trim(),
          walletBalance: toNum(obj.wallet ?? obj.walletBalance ?? obj.balance, 0),
          status: isBlocked ? 'Blocked' : 'Active',
          isBlocked,
          createdAt: parseTs(obj.createdAt ?? obj.joinedAt ?? obj.timestamp),
        });
      }
      list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onChange(list);
    },
    (error) => {
      const msg = formatErr(error);
      console.error('RTDB users listener failed:', msg);
      onError?.(msg);
    },
  );
}

export async function toggleUserBlocked(userId: string, block: boolean): Promise<void> {
  try {
    await rtdbUpdate(dbRef(rtdb, `${USERS_COLLECTION}/${userId}`), {
      blocked: block,
      isBlocked: block,
      status: block ? 'blocked' : 'active',
      updatedAt: rtdbServerTimestamp(),
    });
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB user block toggle failed:', msg);
    throw new Error(msg);
  }
}

// ---------- CAPTAINS & KYC ----------
export interface AdminCaptainDoc {
  key: string;
  label: string;
  src: string;
}

export interface AdminCaptainRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  vehicleType: string;
  vehicleNumber: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Blocked';
  kycStatus: string;
  isBlocked: boolean;
  docs: AdminCaptainDoc[];
  createdAt: Date | null;
}

export function subscribeToAdminCaptains(
  onChange: (items: AdminCaptainRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  return onValue(
    dbRef(rtdb, CAPTAINS_COLLECTION),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange([]);
        return;
      }
      const raw = snapshot.val() as Record<string, unknown>;
      const list: AdminCaptainRecord[] = [];
      for (const [id, entry] of Object.entries(raw)) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const rawStatus = String(obj.status ?? '').trim().toLowerCase();
        const isBlocked = Boolean(obj.blocked || obj.isBlocked || rawStatus === 'blocked' || rawStatus === 'suspended');
        let status: AdminCaptainRecord['status'] = 'Pending';
        if (isBlocked) status = 'Blocked';
        else if (rawStatus === 'approved' || rawStatus === 'active' || rawStatus === 'verified') status = 'Approved';
        else if (rawStatus === 'rejected') status = 'Rejected';

        const docsObj =
          obj.documents && typeof obj.documents === 'object'
            ? (obj.documents as Record<string, unknown>)
            : {};
        const docCandidates: { key: string; label: string; raw: unknown }[] = [
          { key: 'aadhaar', label: 'Aadhaar Card', raw: docsObj.aadhaar ?? docsObj.aadhaarUrl ?? obj.aadhaar ?? obj.aadhaarUrl },
          { key: 'pan', label: 'PAN Card', raw: docsObj.pan ?? docsObj.panUrl ?? obj.pan ?? obj.panUrl },
          {
            key: 'license',
            label: 'Driving License',
            raw: docsObj.license ?? docsObj.drivingLicense ?? docsObj.licenseUrl ?? docsObj.dlUrl ?? obj.license ?? obj.drivingLicense ?? obj.licenseUrl,
          },
          {
            key: 'rc',
            label: 'Vehicle RC',
            raw: docsObj.rc ?? docsObj.rcBook ?? docsObj.vehicleRc ?? docsObj.rcUrl ?? obj.rc ?? obj.vehicleRc ?? obj.rcUrl,
          },
          {
            key: 'selfie',
            label: 'Photo / Selfie',
            raw: docsObj.selfie ?? docsObj.photo ?? obj.selfie ?? obj.profilePhoto ?? obj.photoUrl,
          },
        ];
        const docs: AdminCaptainDoc[] = [];
        for (const c of docCandidates) {
          const src = resolveKycImageSrc(c.raw);
          if (src) docs.push({ key: c.key, label: c.label, src });
        }

        const rawVehicle = String(obj.vehicleType ?? obj.vehicle ?? obj.type ?? 'Bike').trim();
        list.push({
          id,
          name: String(obj.name ?? obj.fullName ?? obj.captainName ?? 'Captain').trim() || 'Captain',
          phone: String(obj.phone ?? obj.mobile ?? obj.mobileNumber ?? '').trim(),
          email: String(obj.email ?? '').trim(),
          vehicleType: rawVehicle || 'Bike',
          vehicleNumber: String(obj.vehicleNumber ?? obj.plateNumber ?? obj.registrationNumber ?? '').trim(),
          status,
          kycStatus: String(obj.kycStatus ?? (docs.length > 0 ? 'Submitted' : 'Pending')).trim(),
          isBlocked,
          docs,
          createdAt: parseTs(obj.createdAt ?? obj.joinedAt ?? obj.timestamp),
        });
      }
      list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onChange(list);
    },
    (error) => {
      const msg = formatErr(error);
      console.error('RTDB captains listener failed:', msg);
      onError?.(msg);
    },
  );
}

export async function updateCaptainStatus(
  captainId: string,
  action: 'approve' | 'reject' | 'block' | 'unblock',
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: rtdbServerTimestamp() };
  if (action === 'approve') {
    payload.status = 'approved';
    payload.kycStatus = 'Verified';
    payload.blocked = false;
    payload.isBlocked = false;
  } else if (action === 'reject') {
    payload.status = 'rejected';
    payload.kycStatus = 'Rejected';
    payload.blocked = false;
    payload.isBlocked = false;
  } else if (action === 'block') {
    payload.status = 'blocked';
    payload.blocked = true;
    payload.isBlocked = true;
  } else {
    payload.status = 'approved';
    payload.blocked = false;
    payload.isBlocked = false;
  }
  try {
    await rtdbUpdate(dbRef(rtdb, `${CAPTAINS_COLLECTION}/${captainId}`), payload);
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB captain status update failed:', msg);
    throw new Error(msg);
  }
}

// ---------- RIDES ----------
export interface AdminRideRecord {
  id: string;
  status: 'Active' | 'Completed' | 'Cancelled';
  rawStatus: string;
  pickup: string;
  drop: string;
  fare: number;
  distanceKm: number | null;
  vehicleType: string;
  paymentMode: string;
  riderName: string;
  riderPhone: string;
  captainName: string;
  captainPhone: string;
  createdAt: Date | null;
}

export function subscribeToAdminRides(
  onChange: (items: AdminRideRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  const ridesQuery = rtdbQuery(dbRef(rtdb, RIDES_COLLECTION), limitToLast(100));
  return onValue(
    ridesQuery,
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange([]);
        return;
      }
      const raw = snapshot.val() as Record<string, unknown>;
      const list: AdminRideRecord[] = [];
      for (const [id, entry] of Object.entries(raw)) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const rawStatus = String(obj.status ?? 'active').trim();
        const lower = rawStatus.toLowerCase();
        let status: AdminRideRecord['status'] = 'Active';
        if (lower.includes('complete') || lower === 'finished' || lower === 'done' || lower === 'paid') {
          status = 'Completed';
        } else if (lower.includes('cancel') || lower === 'rejected') {
          status = 'Cancelled';
        }

        const distanceVal = obj.distanceKm ?? obj.distance;
        const distanceKm =
          typeof distanceVal === 'number' && Number.isFinite(distanceVal)
            ? distanceVal
            : typeof distanceVal === 'string' && distanceVal.trim() && Number.isFinite(Number(distanceVal))
              ? Number(distanceVal)
              : null;

        list.push({
          id,
          status,
          rawStatus,
          pickup: extractAddressText(obj.pickup ?? obj.pickupAddress ?? obj.pickupLocation) || '—',
          drop: extractAddressText(obj.drop ?? obj.dropoff ?? obj.dropAddress ?? obj.destination ?? obj.dropLocation) || '—',
          fare: toNum(obj.fare ?? obj.totalFare ?? obj.amount ?? obj.price, 0),
          distanceKm,
          vehicleType: String(obj.vehicleType ?? obj.vehicle ?? 'Ride').trim() || 'Ride',
          paymentMode: String(obj.paymentMode ?? obj.paymentMethod ?? obj.payment ?? 'Cash').trim() || 'Cash',
          riderName: String(obj.riderName ?? obj.userName ?? obj.passengerName ?? '').trim(),
          riderPhone: String(obj.riderPhone ?? obj.userPhone ?? '').trim(),
          captainName: String(obj.captainName ?? obj.driverName ?? '').trim(),
          captainPhone: String(obj.captainPhone ?? obj.driverPhone ?? '').trim(),
          createdAt: parseTs(obj.createdAt ?? obj.bookedAt ?? obj.timestamp),
        });
      }
      list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onChange(list);
    },
    (error) => {
      const msg = formatErr(error);
      console.error('RTDB rides listener failed:', msg);
      onError?.(msg);
    },
  );
}

// ---------- FARE RATES & COMMISSION ----------
export interface VehicleFareRate {
  baseFare: number;
  perKm: number;
  perMin: number;
  minFare: number;
}

export interface FareSettings {
  bike: VehicleFareRate;
  auto: VehicleFareRate;
  cab: VehicleFareRate;
  captainCommissionPercent: number;
  distributorCommissionPercent: number;
  updatedAt: Date | null;
}

export const DEFAULT_FARE_SETTINGS: FareSettings = {
  bike: { baseFare: 20, perKm: 7, perMin: 1, minFare: 20 },
  auto: { baseFare: 30, perKm: 11, perMin: 1.5, minFare: 30 },
  cab: { baseFare: 50, perKm: 16, perMin: 2, minFare: 60 },
  captainCommissionPercent: 15,
  distributorCommissionPercent: 5,
  updatedAt: null,
};

function parseVehicleFare(raw: unknown, fallback: VehicleFareRate): VehicleFareRate {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  return {
    baseFare: toNum(obj.baseFare ?? obj.base, fallback.baseFare),
    perKm: toNum(obj.perKm ?? obj.ratePerKm, fallback.perKm),
    perMin: toNum(obj.perMin ?? obj.ratePerMin, fallback.perMin),
    minFare: toNum(obj.minFare ?? obj.minimumFare, fallback.minFare),
  };
}

export function subscribeToFareSettings(
  onChange: (settings: FareSettings) => void,
  onError?: (msg: string) => void,
): () => void {
  return onValue(
    dbRef(rtdb, FARES_PATH),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange(DEFAULT_FARE_SETTINGS);
        return;
      }
      const val = snapshot.val() as Record<string, unknown>;
      const commObj =
        val.commission && typeof val.commission === 'object'
          ? (val.commission as Record<string, unknown>)
          : {};
      onChange({
        bike: parseVehicleFare(val.bike, DEFAULT_FARE_SETTINGS.bike),
        auto: parseVehicleFare(val.auto, DEFAULT_FARE_SETTINGS.auto),
        cab: parseVehicleFare(val.cab, DEFAULT_FARE_SETTINGS.cab),
        captainCommissionPercent: toNum(
          commObj.captainPercent ?? val.captainCommissionPercent ?? val.commissionPercent,
          DEFAULT_FARE_SETTINGS.captainCommissionPercent,
        ),
        distributorCommissionPercent: toNum(
          commObj.distributorPercent ?? val.distributorCommissionPercent,
          DEFAULT_FARE_SETTINGS.distributorCommissionPercent,
        ),
        updatedAt: parseTs(val.updatedAt),
      });
    },
    (error) => {
      const msg = formatErr(error);
      console.error('RTDB fares listener failed:', msg);
      onError?.(msg);
    },
  );
}

export async function saveFareSettings(settings: Omit<FareSettings, 'updatedAt'>): Promise<void> {
  try {
    await rtdbSet(dbRef(rtdb, FARES_PATH), {
      bike: settings.bike,
      auto: settings.auto,
      cab: settings.cab,
      commission: {
        captainPercent: settings.captainCommissionPercent,
        distributorPercent: settings.distributorCommissionPercent,
      },
      captainCommissionPercent: settings.captainCommissionPercent,
      distributorCommissionPercent: settings.distributorCommissionPercent,
      updatedAt: rtdbServerTimestamp(),
    });
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB fares save failed:', msg);
    throw new Error(msg);
  }
}

// ---------- WITHDRAWALS & PAYMENTS ----------
export interface AdminWithdrawalRecord {
  id: string;
  name: string;
  role: string;
  phone: string;
  amount: number;
  method: string;
  upiId: string;
  bankDetails: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  note: string;
  createdAt: Date | null;
}

export function subscribeToAdminWithdrawals(
  onChange: (items: AdminWithdrawalRecord[]) => void,
  onError?: (msg: string) => void,
): () => void {
  return onValue(
    dbRef(rtdb, WITHDRAWALS_COLLECTION),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange([]);
        return;
      }
      const raw = snapshot.val() as Record<string, unknown>;
      const list: AdminWithdrawalRecord[] = [];
      for (const [id, entry] of Object.entries(raw)) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const lower = String(obj.status ?? 'pending').trim().toLowerCase();
        let status: AdminWithdrawalRecord['status'] = 'Pending';
        if (lower === 'approved' || lower === 'paid' || lower === 'completed') status = 'Approved';
        else if (lower === 'rejected' || lower === 'declined') status = 'Rejected';

        const acc = String(obj.bankAccount ?? obj.accountNumber ?? '').trim();
        const ifsc = String(obj.ifsc ?? obj.ifscCode ?? '').trim();
        const bankDetails = acc ? `${acc}${ifsc ? ` (${ifsc})` : ''}` : '';

        list.push({
          id,
          name: String(obj.name ?? obj.userName ?? obj.captainName ?? 'Partner').trim() || 'Partner',
          role: String(obj.role ?? obj.userType ?? 'Captain').trim(),
          phone: String(obj.phone ?? obj.mobile ?? '').trim(),
          amount: toNum(obj.amount, 0),
          method: String(obj.method ?? obj.paymentMode ?? (obj.upiId ? 'UPI' : 'Bank')).trim(),
          upiId: String(obj.upiId ?? obj.upi ?? '').trim(),
          bankDetails,
          status,
          note: String(obj.rejectionReason ?? obj.note ?? '').trim(),
          createdAt: parseTs(obj.createdAt ?? obj.requestedAt ?? obj.timestamp),
        });
      }
      list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onChange(list);
    },
    (error) => {
      const msg = formatErr(error);
      console.error('RTDB withdrawals listener failed:', msg);
      onError?.(msg);
    },
  );
}

export async function updateWithdrawalStatus(
  id: string,
  decision: 'approved' | 'rejected',
  note = '',
): Promise<void> {
  try {
    await rtdbUpdate(dbRef(rtdb, `${WITHDRAWALS_COLLECTION}/${id}`), {
      status: decision,
      rejectionReason: decision === 'rejected' ? note.trim().slice(0, 250) : null,
      processedAt: rtdbServerTimestamp(),
      updatedAt: rtdbServerTimestamp(),
    });
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB withdrawal update failed:', msg);
    throw new Error(msg);
  }
}

// ---------- RATINGS MODERATION ----------
export async function deleteRatingAndRecalculate(ratingId: string): Promise<void> {
  try {
    await rtdbRemove(dbRef(rtdb, `${RATINGS_COLLECTION}/${ratingId}`));
    const snap = await rtdbGet(dbRef(rtdb, RATINGS_COLLECTION));
    let sum = 0;
    let count = 0;
    if (snap.exists()) {
      for (const entry of Object.values(snap.val() as Record<string, unknown>)) {
        if (typeof entry === 'number' && entry > 0 && entry <= 5) {
          sum += entry;
          count += 1;
        } else if (entry && typeof entry === 'object') {
          const obj = entry as Record<string, unknown>;
          const val = Number(obj.stars ?? obj.rating ?? obj.score ?? obj.value);
          if (Number.isFinite(val) && val > 0 && val <= 5) {
            sum += val;
            count += 1;
          }
        }
      }
    }
    if (count === 0) {
      await rtdbRemove(dbRef(rtdb, APP_RATING_PATH));
    } else {
      await rtdbSet(dbRef(rtdb, APP_RATING_PATH), {
        average: Math.round((sum / count) * 10) / 10,
        count,
        updatedAt: rtdbServerTimestamp(),
      });
    }
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB rating delete failed:', msg);
    throw new Error(msg);
  }
}
