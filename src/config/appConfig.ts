/**
 * Central configuration for Hepi Terabel landing page.
 */
export const APP_CONFIG = {
  brandName: 'Hepi Terabel',
  tagline: 'Fast, Affordable & Reliable Rides in Your City — Bike, Auto & Cab.',
  // Official Hepi Terabel direct GitHub Releases Android APK download link.
  apkDownloadUrl: 'https://github.com/mdrajuislam900-oss/hepi-terabel/releases/latest/download/hepi-terabel-latest.apk',
  apkVersionLabel: 'Android APK',
  // Official Hepi Terabel Firebase Realtime Database URL (asia-southeast1).
  realtimeDatabaseUrl: 'https://hepi-terabel-default-rtdb.asia-southeast1.firebasedatabase.app',
  // Official support contact details.
  supportPhone: '+91 6294363152',
  supportPhoneHref: 'tel:+916294363152',
  supportEmail: 'mdrajuislam900@gmail.com',
  supportEmailHref: 'mailto:mdrajuislam900@gmail.com',
  whatsappUrl: 'https://wa.me/916294363152',
  // Verified Firebase Auth admin account (Google Sign-In).
  adminEmail: 'mdrajuislam900@gmail.com',
  // Exact RTDB path matching Android app admin login credentials.
  adminCredentialsRtdbPath: 'app_config/admin_auth',
} as const;

/**
 * Validation rules for distributor applications & status tracking.
 */
export const APPLICATION_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  mobileLength: 10,
  mobilePattern: /^[0-9]{10}$/,
  emailMin: 5,
  emailMax: 150,
  emailPattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  cityMin: 2,
  cityMax: 80,
  districtMin: 2,
  districtMax: 80,
  cityAreaMin: 2,
  cityAreaMax: 120,
  businessExperienceMin: 5,
  businessExperienceMax: 600,
  referenceNumberPattern: /^HT-DIST-[0-9]{5}$/,
} as const;

export const KYC_UPLOAD_LIMITS = {
  maxFileSizeBytes: 10 * 1024 * 1024, // 10 MB raw image before compression
  targetMaxBytes: 150 * 1024, // ~150 KB compressed JPEG target
  maxWidthPx: 800,
  initialJpegQuality: 0.6,
  acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  acceptAttr: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
} as const;
