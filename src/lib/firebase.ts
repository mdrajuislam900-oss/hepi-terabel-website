import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  get as rtdbGet,
  getDatabase,
  ref as dbRef,
  serverTimestamp as rtdbServerTimestamp,
  update as rtdbUpdate,
} from 'firebase/database';
import {
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { APP_CONFIG, APPLICATION_LIMITS, KYC_UPLOAD_LIMITS } from '../config/appConfig';

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app, APP_CONFIG.realtimeDatabaseUrl);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const DISTRIBUTOR_COLLECTION = 'distributor_applications';
export const DISTRIBUTOR_STATUS_COLLECTION = 'distributor_status';
export const DISTRIBUTOR_PHONES_COLLECTION = 'distributor_phones';
export const DISTRIBUTOR_EMAILS_COLLECTION = 'distributor_emails';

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

export type KycDocSlot = 'aadhaar' | 'pan' | 'voter' | 'education';

export interface KycFilesMap {
  aadhaar: File;
  pan: File;
  voter: File;
  education: File;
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
  if (!file) return 'Please select a file to upload.';
  if (!(KYC_UPLOAD_LIMITS.acceptedMimeTypes as readonly string[]).includes(file.type)) {
    return 'Only JPG, PNG, or PDF files are accepted.';
  }
  if (file.size > KYC_UPLOAD_LIMITS.maxFileSizeBytes) {
    return 'File size must be 5 MB or smaller.';
  }
  return null;
}

function fileExtensionForMime(mimeType: string): string {
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'application/pdf') return 'pdf';
  return 'jpg';
}

function uploadSingleKycFile(
  referenceNumber: string,
  slot: KycDocSlot,
  file: File,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const ext = fileExtensionForMime(file.type);
  const storagePath = `distributor_kyc/${referenceNumber}/${slot}.${ext}`;
  const fileRef = storageRef(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file, {
      contentType: file.type,
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress(snapshot.bytesTransferred / snapshot.totalBytes);
        }
      },
      (error) => {
        reject(error);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      },
    );
  });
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
  files: KycFilesMap,
  onProgress?: (overallPercent: number) => void,
): Promise<void> {
  const referenceId = rawReferenceNumber.trim().toUpperCase();
  if (!APPLICATION_LIMITS.referenceNumberPattern.test(referenceId)) {
    throw new Error('Invalid reference number.');
  }

  const progressBySlot: Record<KycDocSlot, number> = {
    aadhaar: 0,
    pan: 0,
    voter: 0,
    education: 0,
  };

  const emitProgress = (slot: KycDocSlot, fraction: number) => {
    progressBySlot[slot] = fraction;
    if (onProgress) {
      const total =
        (progressBySlot.aadhaar +
          progressBySlot.pan +
          progressBySlot.voter +
          progressBySlot.education) /
        4;
      onProgress(Math.min(100, Math.round(total * 100)));
    }
  };

  const [aadhaarUrl, panUrl, voterUrl, educationUrl] = await Promise.all([
    uploadSingleKycFile(referenceId, 'aadhaar', files.aadhaar, (f) => emitProgress('aadhaar', f)),
    uploadSingleKycFile(referenceId, 'pan', files.pan, (f) => emitProgress('pan', f)),
    uploadSingleKycFile(referenceId, 'voter', files.voter, (f) => emitProgress('voter', f)),
    uploadSingleKycFile(referenceId, 'education', files.education, (f) => emitProgress('education', f)),
  ]);

  const timestamp = rtdbServerTimestamp();
  const updates: Record<string, unknown> = {
    [`${DISTRIBUTOR_COLLECTION}/${referenceId}/documents`]: {
      aadhaarUrl,
      panUrl,
      voterUrl,
      educationUrl,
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
