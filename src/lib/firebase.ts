import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  get as rtdbGet,
  getDatabase,
  limitToLast,
  onValue,
  push as rtdbPush,
  query as rtdbQuery,
  ref as dbRef,
  runTransaction as rtdbRunTransaction,
  serverTimestamp as rtdbServerTimestamp,
  set as rtdbSet,
  update as rtdbUpdate,
} from 'firebase/database';
import firebaseConfig from '../../firebase-applet-config.json';
import { APP_CONFIG, APPLICATION_LIMITS, KYC_UPLOAD_LIMITS } from '../config/appConfig';

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app, APP_CONFIG.realtimeDatabaseUrl);
export const auth = getAuth(app);

export const DISTRIBUTOR_COLLECTION = 'distributor_applications';
export const DISTRIBUTOR_STATUS_COLLECTION = 'distributor_status';
export const DISTRIBUTORS_COLLECTION = 'distributors';
export const DISTRIBUTOR_PHONES_COLLECTION = 'distributor_phones';
export const DISTRIBUTOR_EMAILS_COLLECTION = 'distributor_emails';
export const APP_DOWNLOADS_PATH = 'app_stats/downloads';
export const APP_TOTAL_USERS_PATH = 'app_stats/total_users';
export const APP_RATING_PATH = 'app_stats/rating';
export const APP_CONFIG_PATH = 'app_config';
export const USERS_COLLECTION = 'users';
export const RATINGS_COLLECTION = 'ratings';

export interface LiveAppStats {
  downloads: number | null;
  totalUsers: number | null;
  ratingAverage: number | null;
  ratingCount: number;
}

export class DuplicateApplicationError extends Error {
  constructor(message = 'Already applied with this mobile number or email address.') {
    super(message);
    this.name = 'DuplicateApplicationError';
  }
}

export function toSafeEmailKey(rawEmail: string): string {
  return rawEmail
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, ',')
    .replace(/[#$[\]/\\]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_,+-]/g, '_');
}

export type NormalizedApplicationStatus = 'Pending' | 'Approved' | 'Rejected';
export type KycStatusValue = 'Pending' | 'Submitted' | 'Verified' | 'Rejected' | null;
export type KycDocSlot = 'aadhaar' | 'pan' | 'voterId';
export type KycDocDecision = 'pending' | 'approved' | 'rejected';

export interface KycDocReview {
  status: KycDocDecision;
  reason: string;
  updatedAt: Date | null;
}

export type KycReviewsMap = Partial<Record<KycDocSlot, KycDocReview>>;

export interface DistributorApplicationInput {
  fullName: string;
  mobileNumber: string;
  email: string;
  city: string;
  district: string;
  businessExperience: string;
}

export interface DistributorStatusResult {
  referenceNumber: string;
  fullName: string;
  city: string;
  district: string;
  cityArea: string;
  status: NormalizedApplicationStatus;
  kycStatus: KycStatusValue;
  kycReviews: KycReviewsMap;
  rejectionReason: string | null;
  distributorId: string | null;
  distributorPassword: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AdminDistributorRecord {
  referenceId: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  cityArea: string;
  businessExperience: string;
  status: NormalizedApplicationStatus;
  kycStatus: KycStatusValue;
  rejectionReason: string | null;
  distributorId: string | null;
  distributorPassword: string | null;
  documents: {
    aadhaar: string | null;
    pan: string | null;
    voterId: string | null;
    uploadedAt: Date | null;
  };
  kycReviews: KycReviewsMap;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface KycDocumentsPayload {
  aadhaar: string;
  pan: string;
  voterId: string;
}

export interface CompressedKycImage {
  dataUrl: string;
  approxBytes: number;
}

export interface AppUpdateConfig {
  latestVersionCode: number;
  forceUpdate: boolean;
  updatedAt: Date | null;
}

export function isVerifiedAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.trim().toLowerCase() === APP_CONFIG.adminEmail.toLowerCase(),
  );
}

export function subscribeToAuthState(onChange: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, onChange);
}

export async function signInAdminWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  if (!isVerifiedAdminUser(cred.user)) {
    await signOut(auth);
    throw new Error('This Google account is not authorized as a Hepi Terabel admin.');
  }
  return cred.user;
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export async function authenticateAdminWithRtdb(
  adminIdentifier: string,
  password: string,
): Promise<{ ok: true; adminId: string; updatedAt: number | null } | { ok: false; message: string }> {
  const trimmedIdentifier = adminIdentifier.trim().toLowerCase();
  if (!trimmedIdentifier || !password) {
    return { ok: false, message: 'Enter both your Admin ID (or Email) and password.' };
  }

  const configuredPath = APP_CONFIG.adminCredentialsRtdbPath.trim();
  if (!configuredPath) {
    return {
      ok: false,
      message: 'Admin authentication path is not configured.',
    };
  }

  try {
    const snap = await rtdbGet(dbRef(rtdb, configuredPath));
    if (!snap.exists()) {
      return { ok: false, message: 'Admin credentials record was not found at /app_config/admin_auth.' };
    }
    const data = snap.val() as Record<string, unknown>;
    const storedAdminId = typeof data.adminId === 'string' ? data.adminId.trim() : '';
    const storedAdminEmail = typeof data.adminEmail === 'string' ? data.adminEmail.trim() : '';
    const storedAdminPassword = typeof data.adminPassword === 'string' ? data.adminPassword : '';
    const updatedAt =
      typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt) ? data.updatedAt : null;

    const identifierMatches =
      (storedAdminId !== '' && trimmedIdentifier === storedAdminId.toLowerCase()) ||
      (storedAdminEmail !== '' && trimmedIdentifier === storedAdminEmail.toLowerCase());

    if (storedAdminPassword && identifierMatches && password === storedAdminPassword) {
      return {
        ok: true,
        adminId: storedAdminId || storedAdminEmail,
        updatedAt,
      };
    }
    return { ok: false, message: 'Invalid Admin ID/Email or password.' };
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB admin credential check failed:', { code, message, error });
    return { ok: false, message: code ? `[${code}] ${message}` : message };
  }
}

export function resolveKycImageSrc(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:application/pdf')) {
    return trimmed;
  }
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }

  // Raw Base64 string without data: prefix
  const cleanBase64 = trimmed.replace(/\s+/g, '');
  if (cleanBase64.length < 32) return null;

  let mime = 'image/jpeg';
  if (cleanBase64.startsWith('iVBOR')) {
    mime = 'image/png';
  } else if (cleanBase64.startsWith('UklGR')) {
    mime = 'image/webp';
  } else if (cleanBase64.startsWith('R0lGOD')) {
    mime = 'image/gif';
  } else if (cleanBase64.startsWith('JVBER')) {
    mime = 'application/pdf';
  }
  return `data:${mime};base64,${cleanBase64}`;
}

function formatFirebaseError(error: unknown): { code: string; message: string } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);
  return { code, message };
}

function randomFiveDigits(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(10000 + (arr[0] % 90000));
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}

async function generateUniqueReferenceNumber(): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = `HT-DIST-${randomFiveDigits()}`;
    try {
      const [appSnap, statusSnap] = await Promise.all([
        rtdbGet(dbRef(rtdb, `${DISTRIBUTOR_COLLECTION}/${candidate}`)),
        rtdbGet(dbRef(rtdb, `${DISTRIBUTOR_STATUS_COLLECTION}/${candidate}`)),
      ]);
      if (!appSnap.exists() && !statusSnap.exists()) {
        return candidate;
      }
    } catch {
      return candidate;
    }
  }
  const tail = String(10000 + (Date.now() % 90000));
  return `HT-DIST-${tail}`;
}

function normalizeStatus(raw: unknown): NormalizedApplicationStatus {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'approved' || value === 'active') return 'Approved';
  if (value === 'rejected') return 'Rejected';
  return 'Pending';
}

function normalizeKycStatus(raw: unknown): KycStatusValue {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'submitted') return 'Submitted';
  if (value === 'verified') return 'Verified';
  if (value === 'rejected') return 'Rejected';
  if (value === 'pending') return 'Pending';
  return null;
}

function normalizeDocDecision(raw: unknown): KycDocDecision {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'approved' || value === 'verified') return 'approved';
  if (value === 'rejected') return 'rejected';
  return 'pending';
}

function parseKycReviews(raw: unknown): KycReviewsMap {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const result: KycReviewsMap = {};
  const slotMap: { key: KycDocSlot; aliases: string[] }[] = [
    { key: 'aadhaar', aliases: ['aadhaar', 'aadhaarUrl'] },
    { key: 'pan', aliases: ['pan', 'panUrl'] },
    { key: 'voterId', aliases: ['voterId', 'voter', 'voterUrl'] },
  ];

  for (const { key, aliases } of slotMap) {
    for (const alias of aliases) {
      const entry = obj[alias];
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        result[key] = {
          status: normalizeDocDecision(rec.status),
          reason: String(rec.reason ?? '').trim(),
          updatedAt: parseTimestamp(rec.updatedAt),
        };
        break;
      }
    }
  }
  return result;
}

function parseTimestamp(raw: unknown): Date | null {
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

function formatLocationDisplay(city: string, district: string, fallbackArea: string): string {
  if (city && district && city.toLowerCase() !== district.toLowerCase()) {
    return `${city}, ${district}`;
  }
  return city || district || fallbackArea;
}

export function validateDistributorInput(
  raw: DistributorApplicationInput,
): Partial<Record<keyof DistributorApplicationInput, string>> {
  const errors: Partial<Record<keyof DistributorApplicationInput, string>> = {};
  const fullName = raw.fullName.trim();
  const mobileNumber = raw.mobileNumber.replace(/\D/g, '');
  const email = raw.email.trim();
  const city = raw.city.trim();
  const district = raw.district.trim();
  const businessExperience = raw.businessExperience.trim();

  if (fullName.length < APPLICATION_LIMITS.fullNameMin || fullName.length > APPLICATION_LIMITS.fullNameMax) {
    errors.fullName = `Enter your full name (${APPLICATION_LIMITS.fullNameMin}–${APPLICATION_LIMITS.fullNameMax} characters).`;
  }
  if (!APPLICATION_LIMITS.mobilePattern.test(mobileNumber)) {
    errors.mobileNumber = 'Enter a valid 10-digit mobile number.';
  }
  if (
    email.length < APPLICATION_LIMITS.emailMin ||
    email.length > APPLICATION_LIMITS.emailMax ||
    !APPLICATION_LIMITS.emailPattern.test(email)
  ) {
    errors.email = 'Enter a valid email address.';
  }
  if (city.length < APPLICATION_LIMITS.cityMin || city.length > APPLICATION_LIMITS.cityMax) {
    errors.city = 'Enter your city, town, or block in West Bengal.';
  }
  if (district.length < APPLICATION_LIMITS.districtMin || district.length > APPLICATION_LIMITS.districtMax) {
    errors.district = 'Enter your district in West Bengal.';
  }
  if (
    businessExperience.length < APPLICATION_LIMITS.businessExperienceMin ||
    businessExperience.length > APPLICATION_LIMITS.businessExperienceMax
  ) {
    errors.businessExperience = `Briefly describe your business or experience (${APPLICATION_LIMITS.businessExperienceMin}–${APPLICATION_LIMITS.businessExperienceMax} characters).`;
  }

  return errors;
}

export function validateKycFile(file: File | null): string | null {
  if (!file) return 'Please select an image file.';
  if (!(KYC_UPLOAD_LIMITS.acceptedMimeTypes as readonly string[]).includes(file.type)) {
    return 'Please select a valid image (JPG, PNG, or WebP).';
  }
  if (file.size > KYC_UPLOAD_LIMITS.maxFileSizeBytes) {
    return 'Original image size must be 10 MB or smaller.';
  }
  return null;
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64Length = commaIdx >= 0 ? dataUrl.length - commaIdx - 1 : dataUrl.length;
  return Math.ceil((base64Length * 3) / 4);
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image file.'));
    img.src = objectUrl;
  });
}

export async function compressImageToBase64(file: File): Promise<CompressedKycImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const naturalWidth = img.naturalWidth || img.width;
    const naturalHeight = img.naturalHeight || img.height;

    if (!naturalWidth || !naturalHeight) {
      throw new Error('Selected image has invalid dimensions.');
    }

    const attempts: { maxWidth: number; quality: number }[] = [
      { maxWidth: KYC_UPLOAD_LIMITS.maxWidthPx, quality: KYC_UPLOAD_LIMITS.initialJpegQuality },
      { maxWidth: KYC_UPLOAD_LIMITS.maxWidthPx, quality: 0.5 },
      { maxWidth: KYC_UPLOAD_LIMITS.maxWidthPx, quality: 0.4 },
      { maxWidth: 640, quality: 0.45 },
      { maxWidth: 640, quality: 0.35 },
      { maxWidth: 520, quality: 0.35 },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image compression is not supported in this browser.');
    }

    let lastDataUrl = '';
    let lastBytes = 0;

    for (const attempt of attempts) {
      const scale = naturalWidth > attempt.maxWidth ? attempt.maxWidth / naturalWidth : 1;
      const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
      const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

      canvas.width = targetWidth;
      canvas.height = targetHeight;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      lastDataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      lastBytes = estimateDataUrlBytes(lastDataUrl);

      if (lastBytes <= KYC_UPLOAD_LIMITS.targetMaxBytes) {
        return { dataUrl: lastDataUrl, approxBytes: lastBytes };
      }
    }

    return { dataUrl: lastDataUrl, approxBytes: lastBytes };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function submitDistributorApplication(
  raw: DistributorApplicationInput,
): Promise<{ referenceNumber: string }> {
  const fullName = raw.fullName.trim().slice(0, APPLICATION_LIMITS.fullNameMax);
  const phone = raw.mobileNumber.replace(/\D/g, '').slice(0, APPLICATION_LIMITS.mobileLength);
  if (!APPLICATION_LIMITS.mobilePattern.test(phone)) {
    throw new Error('Mobile number must contain exactly 10 digits.');
  }

  const email = raw.email.trim().toLowerCase().slice(0, APPLICATION_LIMITS.emailMax);
  const city = raw.city.trim().slice(0, APPLICATION_LIMITS.cityMax);
  const district = raw.district.trim().slice(0, APPLICATION_LIMITS.districtMax);
  const cityArea = formatLocationDisplay(city, district, '').slice(0, APPLICATION_LIMITS.cityAreaMax);
  const businessExperience = raw.businessExperience
    .trim()
    .slice(0, APPLICATION_LIMITS.businessExperienceMax);

  const safeEmailKey = toSafeEmailKey(email);
  if (!safeEmailKey) {
    throw new Error('Enter a valid email address.');
  }

  const [phoneCheck, emailCheck] = await Promise.allSettled([
    rtdbGet(dbRef(rtdb, `${DISTRIBUTOR_PHONES_COLLECTION}/${phone}`)),
    rtdbGet(dbRef(rtdb, `${DISTRIBUTOR_EMAILS_COLLECTION}/${safeEmailKey}`)),
  ]);

  const phoneExists = phoneCheck.status === 'fulfilled' && phoneCheck.value.exists();
  const emailExists = emailCheck.status === 'fulfilled' && emailCheck.value.exists();

  if (phoneCheck.status === 'rejected') {
    console.error('RTDB phone duplicate check failed:', phoneCheck.reason);
  }
  if (emailCheck.status === 'rejected') {
    console.error('RTDB email duplicate check failed:', emailCheck.reason);
  }

  if (phoneExists && emailExists) {
    throw new DuplicateApplicationError('Already applied with this mobile number and email address.');
  }
  if (phoneExists) {
    throw new DuplicateApplicationError('Already applied with this mobile number.');
  }
  if (emailExists) {
    throw new DuplicateApplicationError('Already applied with this email address.');
  }

  const referenceId = await generateUniqueReferenceNumber();
  const timestamp = rtdbServerTimestamp();

  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}`]: {
      referenceId,
      referenceNumber: referenceId,
      fullName,
      phone,
      mobileNumber: phone,
      email,
      district,
      city,
      cityArea,
      businessExperience,
      status: 'pending',
      source: 'landing_page',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${referenceId}`]: {
      referenceId,
      referenceNumber: referenceId,
      fullName,
      district,
      city,
      cityArea,
      status: 'pending',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    [`${DISTRIBUTOR_PHONES_COLLECTION}/${phone}`]: {
      referenceId,
      referenceNumber: referenceId,
      createdAt: timestamp,
    },
    [`${DISTRIBUTOR_EMAILS_COLLECTION}/${safeEmailKey}`]: {
      referenceId,
      referenceNumber: referenceId,
      createdAt: timestamp,
    },
  };

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
    return { referenceNumber: referenceId };
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB distributor submission failed:', {
      code,
      message,
      referenceId,
      phone,
      safeEmailKey,
      databaseUrl: APP_CONFIG.realtimeDatabaseUrl,
      error,
    });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export async function trackApplicationStatus(
  rawReferenceNumber: string,
): Promise<DistributorStatusResult | null> {
  const normalized = rawReferenceNumber.trim().toUpperCase();
  if (!APPLICATION_LIMITS.referenceNumberPattern.test(normalized)) {
    return null;
  }

  const [appResult, statusResult] = await Promise.allSettled([
    rtdbGet(dbRef(rtdb, `${DISTRIBUTOR_COLLECTION}/${normalized}`)),
    rtdbGet(dbRef(rtdb, `${DISTRIBUTOR_STATUS_COLLECTION}/${normalized}`)),
  ]);

  const appExists = appResult.status === 'fulfilled' && appResult.value.exists();
  const statusExists = statusResult.status === 'fulfilled' && statusResult.value.exists();

  if (appResult.status === 'rejected') {
    console.error('RTDB application lookup failed:', appResult.reason);
  }
  if (statusResult.status === 'rejected') {
    console.error('RTDB status lookup failed:', statusResult.reason);
  }

  if (!appExists && !statusExists) {
    if (appResult.status === 'rejected' && statusResult.status === 'rejected') {
      const { code, message } = formatFirebaseError(statusResult.reason ?? appResult.reason);
      throw new Error(code ? `[${code}] ${message}` : message);
    }
    return null;
  }

  const appData = appExists
    ? ((appResult.value.val() as Record<string, unknown> | null) ?? {})
    : {};
  const statusData = statusExists
    ? ((statusResult.value.val() as Record<string, unknown> | null) ?? {})
    : {};

  const rawCity = String(statusData.city ?? appData.city ?? '').trim();
  const rawDistrict = String(statusData.district ?? appData.district ?? '').trim();
  const rawCityArea = String(statusData.cityArea ?? appData.cityArea ?? '').trim();

  const hasDocuments = Boolean(
    appData.documents && typeof appData.documents === 'object' && Object.keys(appData.documents).length > 0,
  );
  const rawKycStatus = statusData.kycStatus ?? appData.kycStatus ?? (hasDocuments ? 'Submitted' : null);

  const rawDistId = String(statusData.distributorId ?? appData.distributorId ?? '').trim();
  const rawDistPass = String(statusData.distributorPassword ?? appData.distributorPassword ?? '').trim();
  const rawRejection = String(statusData.rejectionReason ?? appData.rejectionReason ?? '').trim();

  const mergedReviews = {
    ...parseKycReviews(appData.kycReviews),
    ...parseKycReviews(statusData.kycReviews),
  };

  return {
    referenceNumber: String(
      statusData.referenceId ??
        statusData.referenceNumber ??
        appData.referenceId ??
        appData.referenceNumber ??
        normalized,
    ),
    fullName: String(statusData.fullName ?? appData.fullName ?? '').trim(),
    city: rawCity,
    district: rawDistrict,
    cityArea: formatLocationDisplay(rawCity, rawDistrict, rawCityArea),
    status: normalizeStatus(statusData.status ?? appData.status),
    kycStatus: normalizeKycStatus(rawKycStatus),
    kycReviews: mergedReviews,
    rejectionReason: rawRejection || null,
    distributorId: rawDistId || null,
    distributorPassword: rawDistPass || null,
    createdAt: parseTimestamp(statusData.createdAt ?? appData.createdAt),
    updatedAt: parseTimestamp(statusData.updatedAt ?? appData.updatedAt),
  };
}

export async function uploadDistributorKycDocuments(
  rawReferenceNumber: string,
  documents: Partial<KycDocumentsPayload>,
): Promise<void> {
  const referenceId = rawReferenceNumber.trim().toUpperCase();
  if (!APPLICATION_LIMITS.referenceNumberPattern.test(referenceId)) {
    throw new Error('Invalid reference number.');
  }

  const entries = (Object.entries(documents) as [KycDocSlot, string | undefined][]).filter(
    (entry): entry is [KycDocSlot, string] =>
      typeof entry[1] === 'string' && entry[1].startsWith('data:image/'),
  );

  if (entries.length === 0) {
    throw new Error('Please select at least one valid KYC image to submit.');
  }

  const timestamp = rtdbServerTimestamp();
  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}/documents/uploadedAt`]: timestamp,
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}/kycStatus`]: 'Submitted',
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}/updatedAt`]: timestamp,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${referenceId}/kycStatus`]: 'Submitted',
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${referenceId}/updatedAt`]: timestamp,
  };

  for (const [slot, dataUrl] of entries) {
    updates[`${DISTRIBUTOR_COLLECTION}/${referenceId}/documents/${slot}`] = dataUrl;
    updates[`${DISTRIBUTOR_COLLECTION}/${referenceId}/kycReviews/${slot}`] = {
      status: 'pending',
      reason: '',
      updatedAt: timestamp,
    };
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${referenceId}/kycReviews/${slot}`] = {
      status: 'pending',
      reason: '',
      updatedAt: timestamp,
    };
  }

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB KYC update failed:', { code, message, referenceId, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export function subscribeToAllDistributorApplications(
  onChange: (records: AdminDistributorRecord[]) => void,
  onError?: (message: string) => void,
): () => void {
  return onValue(
    dbRef(rtdb, DISTRIBUTOR_COLLECTION),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange([]);
        return;
      }

      const raw = snapshot.val() as Record<string, unknown>;
      const list: AdminDistributorRecord[] = [];

      for (const [key, entry] of Object.entries(raw)) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const docsObj =
          obj.documents && typeof obj.documents === 'object'
            ? (obj.documents as Record<string, unknown>)
            : {};

        const city = String(obj.city ?? '').trim();
        const district = String(obj.district ?? '').trim();
        const cityArea = formatLocationDisplay(city, district, String(obj.cityArea ?? '').trim());

        const aadhaar = resolveKycImageSrc(docsObj.aadhaar ?? docsObj.aadhaarUrl);
        const pan = resolveKycImageSrc(docsObj.pan ?? docsObj.panUrl);
        const voterId = resolveKycImageSrc(docsObj.voterId ?? docsObj.voter ?? docsObj.voterUrl);
        const hasAnyDoc = Boolean(aadhaar || pan || voterId);

        const rawDistId = String(obj.distributorId ?? obj.distributor_id ?? '').trim();
        const rawDistPass = String(
          obj.distributorPassword ??
            obj.distributor_password ??
            obj.password ??
            obj.loginPassword ??
            '',
        ).trim();
        const rawRejection = String(obj.rejectionReason ?? '').trim();

        list.push({
          referenceId: String(obj.referenceId ?? obj.referenceNumber ?? key),
          fullName: String(obj.fullName ?? '').trim(),
          phone: String(obj.phone ?? obj.mobileNumber ?? '').trim(),
          email: String(obj.email ?? '').trim(),
          city,
          district,
          cityArea,
          businessExperience: String(obj.businessExperience ?? '').trim(),
          status: normalizeStatus(obj.status),
          kycStatus: normalizeKycStatus(obj.kycStatus ?? (hasAnyDoc ? 'Submitted' : null)),
          rejectionReason: rawRejection || null,
          distributorId: rawDistId || null,
          distributorPassword: rawDistPass || null,
          documents: {
            aadhaar,
            pan,
            voterId,
            uploadedAt: parseTimestamp(docsObj.uploadedAt),
          },
          kycReviews: parseKycReviews(obj.kycReviews),
          createdAt: parseTimestamp(obj.createdAt),
          updatedAt: parseTimestamp(obj.updatedAt),
        });
      }

      list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onChange(list);
    },
    (error) => {
      const { code, message } = formatFirebaseError(error);
      console.error('RTDB admin applications listener failed:', { code, message, error });
      onError?.(code ? `[${code}] ${message}` : message);
    },
  );
}

export async function updateDistributorApplicationStatus(
  record: AdminDistributorRecord,
  nextStatus: 'approved' | 'rejected' | 'pending',
  rejectionReason = '',
): Promise<void> {
  const refId = record.referenceId;
  const timestamp = rtdbServerTimestamp();
  const cleanReason = nextStatus === 'rejected' ? rejectionReason.trim().slice(0, 300) : '';

  const hasCredentials = Boolean(
    record.distributorId?.trim() && record.distributorPassword?.trim(),
  );

  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${refId}/status`]: nextStatus,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/rejectionReason`]: cleanReason || null,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/updatedAt`]: timestamp,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/referenceId`]: refId,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/fullName`]: record.fullName,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/city`]: record.city,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/district`]: record.district,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/cityArea`]: record.cityArea,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/status`]: nextStatus,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/rejectionReason`]: cleanReason || null,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/updatedAt`]: timestamp,
  };

  if (nextStatus === 'rejected') {
    // Clean up rejected applications from active/approved Distributors list and clear credentials
    updates[`${DISTRIBUTOR_COLLECTION}/${refId}/distributorId`] = null;
    updates[`${DISTRIBUTOR_COLLECTION}/${refId}/distributorPassword`] = null;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/active`] = false;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/isActive`] = false;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorId`] = null;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorPassword`] = null;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}`] = null;
  } else if (nextStatus === 'approved' && hasCredentials) {
    // Keep approved + provisioned distributor active/visible in /distributors
    const distId = record.distributorId!.trim();
    const distPw = record.distributorPassword!.trim();
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/active`] = true;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/isActive`] = true;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorId`] = distId;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorPassword`] = distPw;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/referenceId`] = refId;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/distributorId`] = distId;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/distributorPassword`] = distPw;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/password`] = distPw;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/fullName`] = record.fullName;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/phone`] = record.phone;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/email`] = record.email;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/city`] = record.city;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/district`] = record.district;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/cityArea`] = record.cityArea;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/status`] = 'active';
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/active`] = true;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/isActive`] = true;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/updatedAt`] = timestamp;
  } else {
    // Approved without ID/password yet OR reverted to pending: do not show incomplete entry in /distributors
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/active`] = false;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/isActive`] = false;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}`] = null;
  }

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB status sync failed:', { code, message, refId, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export async function reviewSingleKycDocument(
  record: AdminDistributorRecord,
  slot: KycDocSlot,
  decision: 'approved' | 'rejected',
  reason: string,
): Promise<void> {
  const refId = record.referenceId;
  const timestamp = rtdbServerTimestamp();
  const cleanReason = decision === 'rejected' ? reason.trim().slice(0, 300) : '';

  const nextReviews: KycReviewsMap = {
    ...record.kycReviews,
    [slot]: { status: decision, reason: cleanReason, updatedAt: new Date() },
  };
  const anyRejected = (['aadhaar', 'pan', 'voterId'] as KycDocSlot[]).some(
    (s) => nextReviews[s]?.status === 'rejected',
  );
  const nextKycStatus: KycStatusValue = anyRejected
    ? 'Rejected'
    : record.kycStatus === 'Verified'
      ? 'Verified'
      : 'Submitted';

  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${refId}/kycReviews/${slot}`]: {
      status: decision,
      reason: cleanReason,
      updatedAt: timestamp,
    },
    [`${DISTRIBUTOR_COLLECTION}/${refId}/kycStatus`]: nextKycStatus,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/updatedAt`]: timestamp,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/kycReviews/${slot}`]: {
      status: decision,
      reason: cleanReason,
      updatedAt: timestamp,
    },
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/kycStatus`]: nextKycStatus,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/updatedAt`]: timestamp,
  };

  // Only update /distributors if already provisioned with credentials
  if (record.distributorId?.trim() && record.distributorPassword?.trim()) {
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/kycStatus`] = nextKycStatus;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/updatedAt`] = timestamp;
  }

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB KYC doc review failed:', { code, message, refId, slot, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export async function verifyAndActivateDistributor(
  record: AdminDistributorRecord,
  distributorId: string,
  distributorPassword: string,
): Promise<void> {
  const refId = record.referenceId;
  const cleanId = distributorId.trim();
  const cleanPassword = distributorPassword.trim();
  if (cleanId.length < 3) {
    throw new Error('Enter a valid Distributor ID (at least 3 characters).');
  }
  if (cleanPassword.length < 4) {
    throw new Error('Enter a Distributor Password (at least 4 characters).');
  }

  const timestamp = rtdbServerTimestamp();
  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${refId}/status`]: 'approved',
    [`${DISTRIBUTOR_COLLECTION}/${refId}/kycStatus`]: 'Verified',
    [`${DISTRIBUTOR_COLLECTION}/${refId}/distributorId`]: cleanId,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/distributorPassword`]: cleanPassword,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/rejectionReason`]: null,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/updatedAt`]: timestamp,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/referenceId`]: refId,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/fullName`]: record.fullName,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/city`]: record.city,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/district`]: record.district,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/cityArea`]: record.cityArea,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/status`]: 'approved',
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/kycStatus`]: 'Verified',
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorId`]: cleanId,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorPassword`]: cleanPassword,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/rejectionReason`]: null,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/updatedAt`]: timestamp,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/referenceId`]: refId,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/distributorId`]: cleanId,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/distributorPassword`]: cleanPassword,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/password`]: cleanPassword,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/fullName`]: record.fullName,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/phone`]: record.phone,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/email`]: record.email,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/city`]: record.city,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/district`]: record.district,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/cityArea`]: record.cityArea,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/status`]: 'active',
    [`${DISTRIBUTORS_COLLECTION}/${refId}/kycStatus`]: 'Verified',
    [`${DISTRIBUTORS_COLLECTION}/${refId}/active`]: true,
    [`${DISTRIBUTORS_COLLECTION}/${refId}/updatedAt`]: timestamp,
  };

  for (const slot of ['aadhaar', 'pan', 'voterId'] as KycDocSlot[]) {
    if (record.documents[slot]) {
      updates[`${DISTRIBUTOR_COLLECTION}/${refId}/kycReviews/${slot}`] = {
        status: 'approved',
        reason: '',
        updatedAt: timestamp,
      };
      updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/kycReviews/${slot}`] = {
        status: 'approved',
        reason: '',
        updatedAt: timestamp,
      };
    }
  }

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB verify & activate failed:', { code, message, refId, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export interface AdminCreateDistributorInput {
  fullName: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  distributorId: string;
  distributorPassword: string;
}

export async function createDistributorByAdmin(
  input: AdminCreateDistributorInput,
): Promise<{ referenceId: string }> {
  const fullName = input.fullName.trim().slice(0, APPLICATION_LIMITS.fullNameMax);
  const phone = input.phone.replace(/\D/g, '').slice(0, APPLICATION_LIMITS.mobileLength);
  const email = input.email.trim().toLowerCase().slice(0, APPLICATION_LIMITS.emailMax);
  const city = input.city.trim().slice(0, APPLICATION_LIMITS.cityMax);
  const district = input.district.trim().slice(0, APPLICATION_LIMITS.districtMax);
  const distributorId = input.distributorId.trim();
  const distributorPassword = input.distributorPassword.trim();

  if (fullName.length < 2) {
    throw new Error('Enter the distributor full name (at least 2 characters).');
  }
  if (!APPLICATION_LIMITS.mobilePattern.test(phone)) {
    throw new Error('Enter a valid 10-digit mobile number.');
  }
  if (email && !APPLICATION_LIMITS.emailPattern.test(email)) {
    throw new Error('Enter a valid email address or leave email blank.');
  }
  if (city.length < 2 || district.length < 2) {
    throw new Error('Enter both city/town and district.');
  }
  if (distributorId.length < 3) {
    throw new Error('Distributor ID is required (at least 3 characters).');
  }
  if (distributorPassword.length < 4) {
    throw new Error('Password is required (at least 4 characters).');
  }

  const referenceId = await generateUniqueReferenceNumber();
  const cityArea = formatLocationDisplay(city, district, '');
  const timestamp = rtdbServerTimestamp();

  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}`]: {
      referenceId,
      referenceNumber: referenceId,
      fullName,
      phone,
      mobileNumber: phone,
      email,
      city,
      district,
      cityArea,
      businessExperience: 'Created directly by Admin',
      status: 'approved',
      kycStatus: 'Verified',
      distributorId,
      distributorPassword,
      source: 'admin_panel',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${referenceId}`]: {
      referenceId,
      referenceNumber: referenceId,
      fullName,
      city,
      district,
      cityArea,
      status: 'approved',
      kycStatus: 'Verified',
      distributorId,
      distributorPassword,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    [`${DISTRIBUTORS_COLLECTION}/${referenceId}`]: {
      referenceId,
      distributorId,
      distributorPassword,
      password: distributorPassword,
      fullName,
      phone,
      email,
      city,
      district,
      cityArea,
      status: 'active',
      kycStatus: 'Verified',
      active: true,
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    [`${DISTRIBUTOR_PHONES_COLLECTION}/${phone}`]: {
      referenceId,
      referenceNumber: referenceId,
      createdAt: timestamp,
    },
  };

  if (email) {
    const safeEmailKey = toSafeEmailKey(email);
    if (safeEmailKey) {
      updates[`${DISTRIBUTOR_EMAILS_COLLECTION}/${safeEmailKey}`] = {
        referenceId,
        referenceNumber: referenceId,
        createdAt: timestamp,
      };
    }
  }

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
    return { referenceId };
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB create distributor failed:', { code, message, referenceId, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export async function updateDistributorCredentials(
  record: AdminDistributorRecord,
  distributorId: string,
  distributorPassword: string,
): Promise<void> {
  const refId = record.referenceId;
  const cleanId = distributorId.trim();
  const cleanPassword = distributorPassword.trim();
  if (cleanId.length < 3) {
    throw new Error('Distributor ID is required (at least 3 characters).');
  }
  if (cleanPassword.length < 4) {
    throw new Error('Password is required (at least 4 characters).');
  }

  if (record.status === 'Rejected') {
    throw new Error('Cannot issue credentials for a rejected application. Approve it first.');
  }

  const timestamp = rtdbServerTimestamp();
  const isApproved = record.status === 'Approved';
  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${refId}/distributorId`]: cleanId,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/distributorPassword`]: cleanPassword,
    [`${DISTRIBUTOR_COLLECTION}/${refId}/updatedAt`]: timestamp,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/referenceId`]: refId,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/fullName`]: record.fullName,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/city`]: record.city,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/district`]: record.district,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/cityArea`]: record.cityArea,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorId`]: cleanId,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/distributorPassword`]: cleanPassword,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/updatedAt`]: timestamp,
  };

  if (isApproved) {
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/active`] = true;
    updates[`${DISTRIBUTOR_STATUS_COLLECTION}/${refId}/isActive`] = true;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/referenceId`] = refId;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/distributorId`] = cleanId;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/distributorPassword`] = cleanPassword;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/password`] = cleanPassword;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/fullName`] = record.fullName;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/phone`] = record.phone;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/email`] = record.email;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/city`] = record.city;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/district`] = record.district;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/cityArea`] = record.cityArea;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/status`] = 'active';
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/active`] = true;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/isActive`] = true;
    updates[`${DISTRIBUTORS_COLLECTION}/${refId}/updatedAt`] = timestamp;
  }

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB update distributor credentials failed:', { code, message, refId, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export function subscribeToAppConfig(onChange: (config: AppUpdateConfig) => void): () => void {
  return onValue(
    dbRef(rtdb, APP_CONFIG_PATH),
    (snapshot) => {
      const val = snapshot.exists() ? ((snapshot.val() as Record<string, unknown>) ?? {}) : {};
      const rawVersion = Number(val.latest_version_code);
      onChange({
        latestVersionCode: Number.isFinite(rawVersion) && rawVersion >= 0 ? Math.floor(rawVersion) : 1,
        forceUpdate: Boolean(val.force_update),
        updatedAt: parseTimestamp(val.updatedAt),
      });
    },
    (error) => {
      console.error('RTDB app_config listener failed:', error);
    },
  );
}

export async function updateAppConfig(config: {
  latestVersionCode: number;
  forceUpdate: boolean;
}): Promise<void> {
  const version = Math.max(1, Math.floor(config.latestVersionCode));
  const updates: Record<string, unknown> = {
    [`${APP_CONFIG_PATH}/latest_version_code`]: version,
    [`${APP_CONFIG_PATH}/force_update`]: Boolean(config.forceUpdate),
    [`${APP_CONFIG_PATH}/updatedAt`]: rtdbServerTimestamp(),
  };

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB app_config update failed:', { code, message, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

function toSafeCount(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.floor(raw);
  }
  return null;
}

function extractRatingScore(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0 && raw <= 5) {
    return raw;
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const candidate = obj.rating ?? obj.stars ?? obj.score ?? obj.value;
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0 && candidate <= 5) {
      return candidate;
    }
  }
  return null;
}

function parseAppStatsRating(raw: unknown): { average: number | null; count: number | null } {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0 && raw <= 5) {
    return { average: Math.round(raw * 10) / 10, count: null };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const avgCandidate = obj.average ?? obj.avg ?? obj.rating ?? obj.score;
    const countCandidate = obj.count ?? obj.total ?? obj.totalReviews ?? obj.reviews;
    const average =
      typeof avgCandidate === 'number' && Number.isFinite(avgCandidate) && avgCandidate > 0 && avgCandidate <= 5
        ? Math.round(avgCandidate * 10) / 10
        : null;
    const count = toSafeCount(countCandidate);
    return { average, count };
  }
  return { average: null, count: null };
}

function computeRatingsCollection(raw: unknown): { average: number | null; count: number } {
  if (!raw || typeof raw !== 'object') {
    return { average: null, count: 0 };
  }
  let sum = 0;
  let count = 0;
  for (const entry of Object.values(raw as Record<string, unknown>)) {
    const score = extractRatingScore(entry);
    if (score !== null) {
      sum += score;
      count += 1;
    }
  }
  if (count === 0) {
    return { average: null, count: 0 };
  }
  return { average: Math.round((sum / count) * 10) / 10, count };
}

export async function incrementDownloadCount(): Promise<number | null> {
  try {
    const result = await rtdbRunTransaction(dbRef(rtdb, APP_DOWNLOADS_PATH), (current) => {
      const numeric =
        typeof current === 'number' && Number.isFinite(current) && current >= 0
          ? Math.floor(current)
          : 0;
      return numeric + 1;
    });
    const nextVal = result.snapshot.val();
    return toSafeCount(nextVal);
  } catch (error) {
    console.error('RTDB download counter transaction failed:', error);
    return null;
  }
}

export function subscribeToLiveAppStats(onChange: (stats: LiveAppStats) => void): () => void {
  let downloads: number | null = null;
  let usersNodeCount: number | null = null;
  let usersNodeAllowed = true;
  let fallbackTotalUsers: number | null = null;
  let statsRating: { average: number | null; count: number | null } = { average: null, count: null };
  let collectionRating: { average: number | null; count: number } = { average: null, count: 0 };

  const emit = () => {
    const totalUsers =
      usersNodeAllowed && usersNodeCount !== null && usersNodeCount > 0
        ? usersNodeCount
        : (fallbackTotalUsers ?? (usersNodeAllowed ? usersNodeCount : null));

    const ratingAverage = statsRating.average ?? collectionRating.average;
    const ratingCount = statsRating.count ?? collectionRating.count;

    onChange({
      downloads,
      totalUsers,
      ratingAverage,
      ratingCount,
    });
  };

  const unsubDownloads = onValue(
    dbRef(rtdb, APP_DOWNLOADS_PATH),
    (snapshot) => {
      downloads = snapshot.exists() ? (toSafeCount(snapshot.val()) ?? 0) : 0;
      emit();
    },
    (error) => {
      console.error('RTDB downloads listener failed:', error);
    },
  );

  const unsubUsers = onValue(
    dbRef(rtdb, USERS_COLLECTION),
    (snapshot) => {
      usersNodeAllowed = true;
      const val = snapshot.exists() ? snapshot.val() : null;
      usersNodeCount = val && typeof val === 'object' ? Object.keys(val as Record<string, unknown>).length : 0;
      emit();
    },
    (error) => {
      usersNodeAllowed = false;
      console.error('RTDB users count listener failed:', error);
      emit();
    },
  );

  const unsubFallbackUsers = onValue(
    dbRef(rtdb, APP_TOTAL_USERS_PATH),
    (snapshot) => {
      fallbackTotalUsers = snapshot.exists() ? toSafeCount(snapshot.val()) : null;
      emit();
    },
    (error) => {
      console.error('RTDB fallback total_users listener failed:', error);
    },
  );

  const unsubStatsRating = onValue(
    dbRef(rtdb, APP_RATING_PATH),
    (snapshot) => {
      statsRating = snapshot.exists() ? parseAppStatsRating(snapshot.val()) : { average: null, count: null };
      emit();
    },
    (error) => {
      console.error('RTDB rating listener failed:', error);
    },
  );

  const unsubRatingsList = onValue(
    dbRef(rtdb, RATINGS_COLLECTION),
    (snapshot) => {
      collectionRating = snapshot.exists() ? computeRatingsCollection(snapshot.val()) : { average: null, count: 0 };
      emit();
    },
    (error) => {
      console.error('RTDB ratings list listener failed:', error);
    },
  );

  return () => {
    unsubDownloads();
    unsubUsers();
    unsubFallbackUsers();
    unsubStatsRating();
    unsubRatingsList();
  };
}

export type ReviewerRole = 'Rider' | 'Captain' | 'Distributor' | '';

export interface AppRatingReview {
  id: string;
  stars: number;
  name: string;
  role: ReviewerRole;
  comment: string;
  createdAt: Date | null;
}

export interface RatingSubmissionInput {
  stars: number;
  name: string;
  role: ReviewerRole;
  comment: string;
}

function normalizeReviewerRole(raw: unknown): ReviewerRole {
  const val = String(raw ?? '').trim();
  if (val === 'Rider' || val === 'Captain' || val === 'Distributor') {
    return val;
  }
  return '';
}

export async function submitAppRating(input: RatingSubmissionInput): Promise<void> {
  const stars = Math.round(input.stars);
  if (!Number.isFinite(stars) || stars < 1 || stars > 5) {
    throw new Error('Please select a star rating from 1 to 5.');
  }

  const name = input.name.trim().slice(0, 60);
  if (name.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }

  const comment = input.comment.trim().slice(0, 500);
  if (comment.length < 5) {
    throw new Error('Please write a short comment (at least 5 characters).');
  }

  const role = normalizeReviewerRole(input.role);
  const newRatingRef = rtdbPush(dbRef(rtdb, RATINGS_COLLECTION));

  try {
    await rtdbSet(newRatingRef, {
      stars,
      name,
      role,
      comment,
      createdAt: rtdbServerTimestamp(),
    });

    const allRatingsSnap = await rtdbGet(dbRef(rtdb, RATINGS_COLLECTION));
    const computed = allRatingsSnap.exists()
      ? computeRatingsCollection(allRatingsSnap.val())
      : { average: stars, count: 1 };

    await rtdbSet(dbRef(rtdb, APP_RATING_PATH), {
      average: computed.average ?? stars,
      count: computed.count || 1,
      updatedAt: rtdbServerTimestamp(),
    });
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB rating submission failed:', { code, message, error });
    throw new Error(code ? `[${code}] ${message}` : message);
  }
}

export function subscribeToAppRatings(
  onChange: (reviews: AppRatingReview[]) => void,
  maxItems = 20,
): () => void {
  const ratingsQuery = rtdbQuery(dbRef(rtdb, RATINGS_COLLECTION), limitToLast(maxItems));

  return onValue(
    ratingsQuery,
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange([]);
        return;
      }

      const raw = snapshot.val() as Record<string, unknown>;
      const list: AppRatingReview[] = [];

      for (const [id, entry] of Object.entries(raw)) {
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const score = extractRatingScore(obj);
        if (score === null) continue;

        list.push({
          id,
          stars: Math.round(score),
          name: String(obj.name ?? 'Anonymous').trim() || 'Anonymous',
          role: normalizeReviewerRole(obj.role),
          comment: String(obj.comment ?? '').trim(),
          createdAt: parseTimestamp(obj.createdAt),
        });
      }

      list.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onChange(list);
    },
    (error) => {
      console.error('RTDB ratings subscription failed:', error);
    },
  );
}
