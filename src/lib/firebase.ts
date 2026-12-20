import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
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
export const DISTRIBUTOR_PHONES_COLLECTION = 'distributor_phones';
export const DISTRIBUTOR_EMAILS_COLLECTION = 'distributor_emails';
export const APP_DOWNLOADS_PATH = 'app_stats/downloads';
export const APP_TOTAL_USERS_PATH = 'app_stats/total_users';
export const APP_RATING_PATH = 'app_stats/rating';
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
  distributorId: string | null;
  distributorPassword: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type KycDocSlot = 'aadhaar' | 'pan' | 'voterId';

export interface KycDocumentsPayload {
  aadhaar: string;
  pan: string;
  voterId: string;
}

export interface CompressedKycImage {
  dataUrl: string;
  approxBytes: number;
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
  if (value === 'approved') return 'Approved';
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

      // White background prevents transparent PNG regions from turning black in JPEG output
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

  // Pre-check duplicate mobile number and email address in RTDB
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
    distributorId: rawDistId || null,
    distributorPassword: rawDistPass || null,
    createdAt: parseTimestamp(statusData.createdAt ?? appData.createdAt),
    updatedAt: parseTimestamp(statusData.updatedAt ?? appData.updatedAt),
  };
}

export async function uploadDistributorKycDocuments(
  rawReferenceNumber: string,
  documents: KycDocumentsPayload,
): Promise<void> {
  const referenceId = rawReferenceNumber.trim().toUpperCase();
  if (!APPLICATION_LIMITS.referenceNumberPattern.test(referenceId)) {
    throw new Error('Invalid reference number.');
  }

  if (
    !documents.aadhaar.startsWith('data:image/') ||
    !documents.pan.startsWith('data:image/') ||
    !documents.voterId.startsWith('data:image/')
  ) {
    throw new Error('All three KYC images (Aadhaar, PAN, and Voter ID) are required.');
  }

  const timestamp = rtdbServerTimestamp();
  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}/documents`]: {
      aadhaar: documents.aadhaar,
      pan: documents.pan,
      voterId: documents.voterId,
      uploadedAt: timestamp,
    },
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}/kycStatus`]: 'Submitted',
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}/updatedAt`]: timestamp,
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${referenceId}/kycStatus`]: 'Submitted',
    [`${DISTRIBUTOR_STATUS_COLLECTION}/${referenceId}/updatedAt`]: timestamp,
  };

  try {
    await rtdbUpdate(dbRef(rtdb), updates);
  } catch (error) {
    const { code, message } = formatFirebaseError(error);
    console.error('RTDB KYC update failed:', { code, message, referenceId, error });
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

    // Recalculate aggregate rating cleanly from /ratings and sync /app_stats/rating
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
