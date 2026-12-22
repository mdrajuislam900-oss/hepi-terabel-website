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
  DISTRIBUTOR_COLLECTION,
  DISTRIBUTOR_STATUS_COLLECTION,
  DISTRIBUTORS_COLLECTION,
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
  distributorCommissionPercent: 2,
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
          val.distributorCommissionPercent ??
            commObj.distributorPercent ??
            val.defaultDistributorCommission,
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

export async function saveDefaultDistributorCommissionPercent(percent: number): Promise<void> {
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error('Default distributor commission must be between 0% and 100%.');
  }
  const clean = Number(percent.toFixed(2));
  const timestamp = rtdbServerTimestamp();
  const updates: Record<string, unknown> = {
    [`${FARES_PATH}/distributorCommissionPercent`]: clean,
    [`${FARES_PATH}/commission/distributorPercent`]: clean,
    [`${FARES_PATH}/updatedAt`]: timestamp,
  };
  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB default distributor commission save failed:', msg);
    throw new Error(msg);
  }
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

// ---------- MANAGED / ACTIVE DISTRIBUTORS ----------
export interface ManagedDistributorRecord {
  key: string;
  referenceId: string;
  distributorId: string;
  distributorPassword: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  location: string;
  isActive: boolean;
  rawStatus: string;
  kycStatus: string;
  commissionRate: number | null;
  isCustomCommission: boolean;
  defaultCommissionRate: number;
  walletBalance: number;
  totalEarned: number;
  teamCount: number;
  onlineCount: number;
  hasInDistributors: boolean;
  hasInStatus: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

function parseOptionalNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function countCollectionField(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.floor(raw);
  }
  if (Array.isArray(raw)) {
    return raw.length;
  }
  if (raw && typeof raw === 'object') {
    return Object.keys(raw as Record<string, unknown>).length;
  }
  return null;
}

function formatLocationParts(city: string, district: string, fallback: string): string {
  if (city && district && city.toLowerCase() !== district.toLowerCase()) {
    return `${city}, ${district}`;
  }
  return city || district || fallback || '';
}

export function subscribeToManagedDistributors(
  onChange: (items: ManagedDistributorRecord[], defaultCommissionRate: number) => void,
  onError?: (msg: string) => void,
): () => void {
  let distributorsRaw: Record<string, unknown> = {};
  let statusRaw: Record<string, unknown> = {};
  let captainsRaw: Record<string, unknown> = {};
  let defaultCommissionRate = DEFAULT_FARE_SETTINGS.distributorCommissionPercent;
  let distLoaded = false;
  let statusLoaded = false;

  const emit = () => {
    if (!distLoaded && !statusLoaded) return;

    // Pre-aggregate captain team & online counts keyed by normalized distributor identifier
    const teamByDistKey = new Map<string, { total: number; online: number }>();
    for (const capEntry of Object.values(captainsRaw)) {
      if (!capEntry || typeof capEntry !== 'object') continue;
      const cap = capEntry as Record<string, unknown>;
      const refCandidates = [
        cap.distributorId,
        cap.distributorRef,
        cap.referredBy,
        cap.distributorCode,
        cap.distributorKey,
      ]
        .map((v) => String(v ?? '').trim().toLowerCase())
        .filter(Boolean);
      if (refCandidates.length === 0) continue;

      const isOnline = Boolean(
        cap.isOnline === true ||
          cap.online === true ||
          String(cap.onlineStatus ?? cap.availability ?? '').trim().toLowerCase() === 'online',
      );
      const uniqueKeys = new Set(refCandidates);
      for (const k of uniqueKeys) {
        const curr = teamByDistKey.get(k) ?? { total: 0, online: 0 };
        curr.total += 1;
        if (isOnline) curr.online += 1;
        teamByDistKey.set(k, curr);
      }
    }

    const keys = new Set<string>([...Object.keys(distributorsRaw), ...Object.keys(statusRaw)]);
    const items: ManagedDistributorRecord[] = [];

    for (const key of keys) {
      const distVal = distributorsRaw[key];
      const statusVal = statusRaw[key];
      const hasInDistributors = Boolean(distVal && typeof distVal === 'object');
      const hasInStatus = Boolean(statusVal && typeof statusVal === 'object');
      if (!hasInDistributors && !hasInStatus) continue;

      const distObj = hasInDistributors ? (distVal as Record<string, unknown>) : {};
      const statusObj = hasInStatus ? (statusVal as Record<string, unknown>) : {};

      const combinedStatus = String(distObj.status ?? statusObj.status ?? '').trim().toLowerCase();

      // Exclude rejected or pending records from the active/approved Distributors directory
      if (
        combinedStatus === 'rejected' ||
        combinedStatus === 'declined' ||
        combinedStatus === 'pending'
      ) {
        continue;
      }

      // If entry exists only in /distributor_status, only include approved/active/inactive/verified records
      if (!hasInDistributors) {
        const isAllowedStatus =
          combinedStatus === 'approved' ||
          combinedStatus === 'active' ||
          combinedStatus === 'inactive' ||
          combinedStatus === 'verified' ||
          combinedStatus === 'suspended' ||
          combinedStatus === 'blocked';
        if (!isAllowedStatus) continue;
      }

      const explicitActiveFlag =
        typeof distObj.active === 'boolean'
          ? distObj.active
          : typeof distObj.isActive === 'boolean'
            ? distObj.isActive
            : typeof statusObj.active === 'boolean'
              ? statusObj.active
              : typeof statusObj.isActive === 'boolean'
                ? statusObj.isActive
                : null;

      let isActive = true;
      if (explicitActiveFlag !== null) {
        isActive = explicitActiveFlag;
      } else if (
        combinedStatus === 'inactive' ||
        combinedStatus === 'disabled' ||
        combinedStatus === 'blocked' ||
        combinedStatus === 'suspended'
      ) {
        isActive = false;
      } else if (combinedStatus === 'active' || combinedStatus === 'approved' || combinedStatus === 'verified') {
        isActive = true;
      }

      const referenceId = String(
        distObj.referenceId ?? statusObj.referenceId ?? statusObj.referenceNumber ?? key,
      ).trim();
      const distributorId = String(
        distObj.distributorId ??
          distObj.distributor_id ??
          statusObj.distributorId ??
          statusObj.distributor_id ??
          '',
      ).trim();
      const distributorPassword = String(
        distObj.distributorPassword ??
          distObj.distributor_password ??
          distObj.password ??
          distObj.loginPassword ??
          statusObj.distributorPassword ??
          statusObj.distributor_password ??
          statusObj.password ??
          statusObj.loginPassword ??
          '',
      ).trim();

      // Only show provisioned distributors once BOTH Distributor ID and Password are created
      if (!distributorId || !distributorPassword) {
        continue;
      }

      const fullName =
        String(
          distObj.fullName ?? distObj.name ?? statusObj.fullName ?? statusObj.name ?? 'Distributor',
        ).trim() || 'Distributor';
      const phone = String(
        distObj.phone ??
          distObj.mobile ??
          distObj.mobileNumber ??
          statusObj.phone ??
          statusObj.mobileNumber ??
          '',
      ).trim();
      const email = String(distObj.email ?? statusObj.email ?? '').trim();
      const city = String(distObj.city ?? statusObj.city ?? '').trim();
      const district = String(distObj.district ?? statusObj.district ?? '').trim();
      const rawArea = String(
        distObj.cityArea ??
          distObj.location ??
          distObj.area ??
          statusObj.cityArea ??
          statusObj.location ??
          statusObj.area ??
          '',
      ).trim();
      const location = formatLocationParts(city, district, rawArea);

      const customCommission = parseOptionalNumber(
        distObj.customCommissionRate ??
          distObj.commissionRate ??
          distObj.commissionPercent ??
          distObj.commission ??
          statusObj.customCommissionRate ??
          statusObj.commissionRate ??
          statusObj.commissionPercent,
      );
      const isCustomCommission =
        customCommission !== null ||
        Boolean(distObj.isCustomCommission || statusObj.isCustomCommission);

      const walletBalance = toNum(
        distObj.wallet ??
          distObj.walletBalance ??
          distObj.balance ??
          statusObj.wallet ??
          statusObj.walletBalance,
        0,
      );
      const totalEarned = toNum(
        distObj.totalEarned ??
          distObj.totalEarnings ??
          distObj.earned ??
          distObj.lifetimeEarnings ??
          statusObj.totalEarned ??
          statusObj.totalEarnings,
        0,
      );

      // Explicit team/online counts on the distributor record, falling back to /captains match
      const matchedStats =
        (distributorId ? teamByDistKey.get(distributorId.toLowerCase()) : undefined) ??
        (referenceId ? teamByDistKey.get(referenceId.toLowerCase()) : undefined) ??
        teamByDistKey.get(key.toLowerCase()) ?? { total: 0, online: 0 };

      const explicitTeam = countCollectionField(
        distObj.teamCount ?? distObj.totalTeam ?? distObj.captainsCount ?? distObj.team ?? statusObj.teamCount,
      );
      const explicitOnline = countCollectionField(
        distObj.onlineCount ??
          distObj.onlineTeam ??
          distObj.onlineCaptains ??
          distObj.activeTeam ??
          statusObj.onlineCount,
      );

      items.push({
        key,
        referenceId,
        distributorId,
        distributorPassword,
        fullName,
        phone,
        email,
        city,
        district,
        location,
        isActive,
        rawStatus: combinedStatus || (isActive ? 'active' : 'inactive'),
        kycStatus: String(distObj.kycStatus ?? statusObj.kycStatus ?? 'Verified').trim(),
        commissionRate: customCommission,
        isCustomCommission,
        defaultCommissionRate,
        walletBalance,
        totalEarned,
        teamCount: explicitTeam ?? matchedStats.total,
        onlineCount: explicitOnline ?? matchedStats.online,
        hasInDistributors,
        hasInStatus,
        createdAt: parseTs(distObj.createdAt ?? statusObj.createdAt),
        updatedAt: parseTs(distObj.updatedAt ?? statusObj.updatedAt),
      });
    }

    items.sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      const ta = b.updatedAt?.getTime() ?? b.createdAt?.getTime() ?? 0;
      const tb = a.updatedAt?.getTime() ?? a.createdAt?.getTime() ?? 0;
      return ta - tb;
    });

    onChange(items, defaultCommissionRate);
  };

  const unsubDist = onValue(
    dbRef(rtdb, DISTRIBUTORS_COLLECTION),
    (snapshot) => {
      distributorsRaw = snapshot.exists() ? ((snapshot.val() as Record<string, unknown>) ?? {}) : {};
      distLoaded = true;
      emit();
    },
    (error) => {
      const msg = formatErr(error);
      console.error('RTDB /distributors listener failed:', msg);
      distLoaded = true;
      onError?.(msg);
      emit();
    },
  );

  const unsubStatus = onValue(
    dbRef(rtdb, DISTRIBUTOR_STATUS_COLLECTION),
    (snapshot) => {
      statusRaw = snapshot.exists() ? ((snapshot.val() as Record<string, unknown>) ?? {}) : {};
      statusLoaded = true;
      emit();
    },
    (error) => {
      const msg = formatErr(error);
      console.error('RTDB /distributor_status listener failed:', msg);
      statusLoaded = true;
      onError?.(msg);
      emit();
    },
  );

  const unsubCaptains = onValue(
    dbRef(rtdb, CAPTAINS_COLLECTION),
    (snapshot) => {
      captainsRaw = snapshot.exists() ? ((snapshot.val() as Record<string, unknown>) ?? {}) : {};
      emit();
    },
    () => {
      // Optional enrichment; do not block distributors list if captains cannot be read
    },
  );

  const unsubFares = onValue(
    dbRef(rtdb, FARES_PATH),
    (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, unknown>;
        const commObj =
          val.commission && typeof val.commission === 'object'
            ? (val.commission as Record<string, unknown>)
            : {};
        defaultCommissionRate = toNum(
          val.distributorCommissionPercent ??
            commObj.distributorPercent ??
            val.defaultDistributorCommission,
          DEFAULT_FARE_SETTINGS.distributorCommissionPercent,
        );
      } else {
        defaultCommissionRate = DEFAULT_FARE_SETTINGS.distributorCommissionPercent;
      }
      emit();
    },
    () => {
      // Keep default fallback rate
    },
  );

  return () => {
    unsubDist();
    unsubStatus();
    unsubCaptains();
    unsubFares();
  };
}

export async function toggleManagedDistributorActive(
  item: ManagedDistributorRecord,
  nextActive: boolean,
): Promise<void> {
  const key = item.key;
  const timestamp = rtdbServerTimestamp();
  const updates: Record<string, unknown> = {
    [`${DISTRIBUTORS_COLLECTION}/${key}/referenceId`]: item.referenceId || key,
    [`${DISTRIBUTORS_COLLECTION}/${key}/fullName`]: item.fullName,
    [`${DISTRIBUTORS_COLLECTION}/${key}/phone`]: item.phone,
    [`${DISTRIBUTORS_COLLECTION}/${key}/cityArea`]: item.location,
    [`${DISTRIBUTORS_COLLECTION}/${key}/active`]: nextActive,
    [`${DISTRIBUTORS_COLLECTION}/${key}/isActive`]: nextActive,
    [`${DISTRIBUTORS_COLLECTION}/${key}/status`]: nextActive ? 'active' : 'inactive',
    [`${DISTRIBUTORS_COLLECTION}/${key}/updatedAt`]: timestamp,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/referenceId`]: item.referenceId || key,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/fullName`]: item.fullName,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/active`]: nextActive,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/isActive`]: nextActive,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/status`]: nextActive ? 'approved' : 'inactive',
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/updatedAt`]: timestamp,
  };
  if (item.distributorId) {
    updates[`${DISTRIBUTORS_COLLECTION}/${key}/distributorId`] = item.distributorId;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/distributorId`] = item.distributorId;
  }

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB toggle distributor active failed:', msg);
    throw new Error(msg);
  }
}

export interface UpdateManagedDistributorPayload {
  fullName: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  distributorId: string;
  distributorPassword: string;
  commissionRate: number | null;
  isActive: boolean;
}

export async function updateManagedDistributor(
  item: ManagedDistributorRecord,
  payload: UpdateManagedDistributorPayload,
): Promise<void> {
  const key = item.key;
  const fullName = payload.fullName.trim();
  const phone = payload.phone.replace(/\D/g, '').slice(0, 10);
  const email = payload.email.trim().toLowerCase();
  const city = payload.city.trim();
  const district = payload.district.trim();
  const distributorId = payload.distributorId.trim();
  const distributorPassword = payload.distributorPassword.trim();
  const isActive = Boolean(payload.isActive);

  if (fullName.length < 2) {
    throw new Error('Enter a valid distributor name (at least 2 characters).');
  }
  if (phone && !/^[0-9]{10}$/.test(phone)) {
    throw new Error('Mobile number must be 10 digits.');
  }
  if (!distributorId || distributorId.length < 3) {
    throw new Error('Distributor ID is required (at least 3 characters).');
  }
  if (!distributorPassword || distributorPassword.length < 4) {
    throw new Error('Password is required (at least 4 characters).');
  }
  if (
    payload.commissionRate !== null &&
    (!Number.isFinite(payload.commissionRate) || payload.commissionRate < 0 || payload.commissionRate > 100)
  ) {
    throw new Error('Commission rate must be between 0% and 100%.');
  }

  const location = formatLocationParts(city, district, item.location);
  const timestamp = rtdbServerTimestamp();
  const hasCustom = payload.commissionRate !== null;

  const updates: Record<string, unknown> = {
    [`${DISTRIBUTORS_COLLECTION}/${key}/referenceId`]: item.referenceId || key,
    [`${DISTRIBUTORS_COLLECTION}/${key}/fullName`]: fullName,
    [`${DISTRIBUTORS_COLLECTION}/${key}/phone`]: phone,
    [`${DISTRIBUTORS_COLLECTION}/${key}/email`]: email,
    [`${DISTRIBUTORS_COLLECTION}/${key}/city`]: city,
    [`${DISTRIBUTORS_COLLECTION}/${key}/district`]: district,
    [`${DISTRIBUTORS_COLLECTION}/${key}/cityArea`]: location,
    [`${DISTRIBUTORS_COLLECTION}/${key}/active`]: isActive,
    [`${DISTRIBUTORS_COLLECTION}/${key}/isActive`]: isActive,
    [`${DISTRIBUTORS_COLLECTION}/${key}/status`]: isActive ? 'active' : 'inactive',
    [`${DISTRIBUTORS_COLLECTION}/${key}/commissionRate`]: hasCustom ? payload.commissionRate : null,
    [`${DISTRIBUTORS_COLLECTION}/${key}/customCommissionRate`]: hasCustom ? payload.commissionRate : null,
    [`${DISTRIBUTORS_COLLECTION}/${key}/isCustomCommission`]: hasCustom,
    [`${DISTRIBUTORS_COLLECTION}/${key}/updatedAt`]: timestamp,

    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/referenceId`]: item.referenceId || key,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/fullName`]: fullName,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/city`]: city,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/district`]: district,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/cityArea`]: location,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/active`]: isActive,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/isActive`]: isActive,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/status`]: isActive ? 'approved' : 'inactive',
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/commissionRate`]: hasCustom ? payload.commissionRate : null,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/updatedAt`]: timestamp,
  };

  if (distributorId) {
    updates[`${DISTRIBUTORS_COLLECTION}/${key}/distributorId`] = distributorId;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/distributorId`] = distributorId;
  }
  if (distributorPassword) {
    updates[`${DISTRIBUTORS_COLLECTION}/${key}/distributorPassword`] = distributorPassword;
    updates[`${DISTRIBUTORS_COLLECTION}/${key}/password`] = distributorPassword;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${key}/distributorPassword`] = distributorPassword;
  }

  // Keep /distributor_applications synced only if a record already exists there
  try {
    const appSnap = await rtdbGet(dbRef(rtdb, `${DISTRIBUTOR_COLLECTION}/${key}`));
    if (appSnap.exists()) {
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/fullName`] = fullName;
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/phone`] = phone;
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/email`] = email;
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/city`] = city;
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/district`] = district;
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/cityArea`] = location;
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/commissionRate`] = hasCustom ? payload.commissionRate : null;
      updates[`${DISTRIBUTOR_COLLECTION}/${key}/updatedAt`] = timestamp;
      if (distributorId) {
        updates[`${DISTRIBUTOR_COLLECTION}/${key}/distributorId`] = distributorId;
      }
      if (distributorPassword) {
        updates[`${DISTRIBUTOR_COLLECTION}/${key}/distributorPassword`] = distributorPassword;
      }
    }
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB update managed distributor failed:', msg);
    throw new Error(msg);
  }
}

export async function deleteManagedDistributor(item: ManagedDistributorRecord): Promise<void> {
  const key = item.key;
  const updates: Record<string, unknown> = {
    [`${DISTRIBUTORS_COLLECTION}/${key}`]: null,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${key}`]: null,
  };
  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const msg = formatErr(error);
    console.error('RTDB delete managed distributor failed:', msg);
    throw new Error(msg);
  }
}

