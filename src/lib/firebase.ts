import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { APPLICATION_LIMITS, KYC_UPLOAD_LIMITS } from '../config/appConfig';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const DISTRIBUTOR_COLLECTION = 'distributor_applications';
export const DISTRIBUTOR_STATUS_COLLECTION = 'distributor_status';
export const DISTRIBUTOR_PHONES_COLLECTION = 'distributor_phones';
export const DISTRIBUTOR_EMAILS_COLLECTION = 'distributor_emails';

export class DuplicateApplicationError extends Error {
  constructor() {
    super('Already applied with this mobile number or email address.');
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

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export type NormalizedApplicationStatus = 'Pending' | 'Approved' | 'Rejected';
export type KycStatusValue = 'Pending' | 'Submitted' | 'Verified' | 'Rejected' | null;

export interface DistributorApplicationInput {
  fullName: string;
  mobileNumber: string;
  email: string;
  cityArea: string;
  businessExperience: string;
}

export interface DistributorStatusResult {
  referenceNumber: string;
  fullName: string;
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
      const existing = await getDoc(doc(db, DISTRIBUTOR_STATUS_COLLECTION, candidate));
      if (!existing.exists()) {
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
  const value = String(raw ?? '').trim();
  if (value === 'Submitted' || value === 'Verified' || value === 'Rejected' || value === 'Pending') {
    return value;
  }
  return null;
}

export function validateDistributorInput(
  raw: DistributorApplicationInput,
): Partial<Record<keyof DistributorApplicationInput, string>> {
  const errors: Partial<Record<keyof DistributorApplicationInput, string>> = {};
  const fullName = raw.fullName.trim();
  const mobileNumber = raw.mobileNumber.replace(/\D/g, '');
  const email = raw.email.trim();
  const cityArea = raw.cityArea.trim();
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
  if (cityArea.length < APPLICATION_LIMITS.cityAreaMin || cityArea.length > APPLICATION_LIMITS.cityAreaMax) {
    errors.cityArea = 'Enter your city, area, or district in West Bengal.';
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
  const fileRef = ref(storage, storagePath);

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
  const referenceNumber = await generateUniqueReferenceNumber();
  const fullName = raw.fullName.trim().slice(0, APPLICATION_LIMITS.fullNameMax);
  const mobileNumber = raw.mobileNumber.replace(/\D/g, '').slice(0, APPLICATION_LIMITS.mobileLength);
  if (!APPLICATION_LIMITS.mobilePattern.test(mobileNumber)) {
    throw new Error('Mobile number must contain exactly 10 digits.');
  }

  const email = raw.email.trim().toLowerCase().slice(0, APPLICATION_LIMITS.emailMax);
  const cityArea = raw.cityArea.trim().slice(0, APPLICATION_LIMITS.cityAreaMax);
  const businessExperience = raw.businessExperience.trim().slice(0, APPLICATION_LIMITS.businessExperienceMax);

  const safeEmailKey = toSafeEmailKey(email);

  const batch = writeBatch(db);
  const appRef = doc(db, DISTRIBUTOR_COLLECTION, referenceNumber);
  const statusRef = doc(db, DISTRIBUTOR_STATUS_COLLECTION, referenceNumber);
  const phoneRef = doc(db, DISTRIBUTOR_PHONES_COLLECTION, mobileNumber);
  const emailRef = doc(db, DISTRIBUTOR_EMAILS_COLLECTION, safeEmailKey);

  batch.set(appRef, {
    referenceNumber,
    fullName,
    mobileNumber,
    email,
    cityArea,
    businessExperience,
    status: 'Pending',
    source: 'landing_page',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(statusRef, {
    referenceNumber,
    fullName,
    cityArea,
    status: 'Pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(phoneRef, {
    referenceNumber,
    createdAt: serverTimestamp(),
  });

  batch.set(emailRef, {
    referenceNumber,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { referenceNumber };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    const message = error instanceof Error ? error.message : String(error);

    console.error('Distributor submission failed:', {
      code,
      message,
      referenceNumber,
      mobileNumber,
      safeEmailKey,
      error,
    });

    if (
      code === 'permission-denied' ||
      message.toLowerCase().includes('permission-denied') ||
      message.toLowerCase().includes('insufficient permissions')
    ) {
      throw new DuplicateApplicationError();
    }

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

  const path = `${DISTRIBUTOR_STATUS_COLLECTION}/${normalized}`;
  try {
    const snap = await getDoc(doc(db, DISTRIBUTOR_STATUS_COLLECTION, normalized));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    const rawDistId = typeof data.distributorId === 'string' ? data.distributorId.trim() : '';
    const rawDistPass = typeof data.distributorPassword === 'string' ? data.distributorPassword.trim() : '';
    return {
      referenceNumber: String(data.referenceNumber ?? normalized),
      fullName: String(data.fullName ?? ''),
      cityArea: String(data.cityArea ?? ''),
      status: normalizeStatus(data.status),
      kycStatus: normalizeKycStatus(data.kycStatus),
      distributorId: rawDistId || null,
      distributorPassword: rawDistPass || null,
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : null,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function uploadDistributorKycDocuments(
  rawReferenceNumber: string,
  files: KycFilesMap,
  onProgress?: (overallPercent: number) => void,
): Promise<void> {
  const referenceNumber = rawReferenceNumber.trim().toUpperCase();
  if (!APPLICATION_LIMITS.referenceNumberPattern.test(referenceNumber)) {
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
    uploadSingleKycFile(referenceNumber, 'aadhaar', files.aadhaar, (f) => emitProgress('aadhaar', f)),
    uploadSingleKycFile(referenceNumber, 'pan', files.pan, (f) => emitProgress('pan', f)),
    uploadSingleKycFile(referenceNumber, 'voter', files.voter, (f) => emitProgress('voter', f)),
    uploadSingleKycFile(referenceNumber, 'education', files.education, (f) => emitProgress('education', f)),
  ]);

  const batch = writeBatch(db);
  const appRef = doc(db, DISTRIBUTOR_COLLECTION, referenceNumber);
  const statusRef = doc(db, DISTRIBUTOR_STATUS_COLLECTION, referenceNumber);

  batch.update(appRef, {
    documents: {
      aadhaarUrl,
      panUrl,
      voterUrl,
      educationUrl,
      uploadedAt: serverTimestamp(),
    },
    kycStatus: 'Submitted',
    updatedAt: serverTimestamp(),
  });

  batch.update(statusRef, {
    kycStatus: 'Submitted',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${DISTRIBUTOR_COLLECTION}/${referenceNumber}`);
  }
}
