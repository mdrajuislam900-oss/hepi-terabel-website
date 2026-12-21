import { AlertCircle, CheckCircle2, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { ChangeEvent, FormEvent, useState } from 'react';
import { KYC_UPLOAD_LIMITS } from '../config/appConfig';
import {
  compressImageToBase64,
  type KycDocSlot,
  type KycDocumentsPayload,
  type KycReviewsMap,
  uploadDistributorKycDocuments,
  validateKycFile,
} from '../lib/firebase';

interface KycUploadFormProps {
  referenceNumber: string;
  kycReviews?: KycReviewsMap;
  isReupload?: boolean;
  onSuccess: (updatedSlots: KycDocSlot[]) => void;
}

interface PreparedDoc {
  fileName: string;
  dataUrl: string;
  approxBytes: number;
}

const DOC_FIELDS: { id: KycDocSlot; label: string; hint: string }[] = [
  {
    id: 'aadhaar',
    label: 'Aadhaar Card (Front & Back)',
    hint: 'Clear photo (JPG, PNG, or WebP) showing both sides',
  },
  {
    id: 'pan',
    label: 'PAN Card',
    hint: 'Clear front photo (JPG, PNG, or WebP)',
  },
  {
    id: 'voterId',
    label: 'Voter ID Card',
    hint: 'Clear photo (JPG, PNG, or WebP)',
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function KycUploadForm({
  referenceNumber,
  kycReviews = {},
  isReupload = false,
  onSuccess,
}: KycUploadFormProps) {
  const [docs, setDocs] = useState<Partial<Record<KycDocSlot, PreparedDoc>>>({});
  const [compressing, setCompressing] = useState<Partial<Record<KycDocSlot, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<KycDocSlot, string>>>({});
  const [uploading, setUploading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const rejectedSlots = DOC_FIELDS.filter((f) => kycReviews[f.id]?.status === 'rejected').map(
    (f) => f.id,
  );
  const fieldsToRender =
    isReupload && rejectedSlots.length > 0
      ? DOC_FIELDS.filter((f) => rejectedSlots.includes(f.id))
      : DOC_FIELDS;

  const isAnyCompressing = Object.values(compressing).some(Boolean);

  const handleFileChange = async (slot: KycDocSlot, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    const validationError = validateKycFile(file);
    if (validationError) {
      setErrors((prev) => ({ ...prev, [slot]: validationError }));
      event.target.value = '';
      return;
    }

    setErrors((prev) => ({ ...prev, [slot]: undefined }));
    setSubmitError(null);
    setCompressing((prev) => ({ ...prev, [slot]: true }));

    try {
      const compressed = await compressImageToBase64(file);
      setDocs((prev) => ({
        ...prev,
        [slot]: {
          fileName: file.name,
          dataUrl: compressed.dataUrl,
          approxBytes: compressed.approxBytes,
        },
      }));
    } catch (error) {
      console.error('KYC image compression failed:', error);
      const reason = error instanceof Error ? error.message : 'Could not process this image.';
      setErrors((prev) => ({ ...prev, [slot]: reason }));
      event.target.value = '';
    } finally {
      setCompressing((prev) => ({ ...prev, [slot]: false }));
    }
  };

  const handleRemoveFile = (slot: KycDocSlot) => {
    setDocs((prev) => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
    setErrors((prev) => ({ ...prev, [slot]: undefined }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const nextErrors: Partial<Record<KycDocSlot, string>> = {};
    for (const field of fieldsToRender) {
      if (!docs[field.id]?.dataUrl) {
        nextErrors[field.id] = `Please select your ${field.label} image.`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload: Partial<KycDocumentsPayload> = {};
    const updatedSlots: KycDocSlot[] = [];
    for (const field of fieldsToRender) {
      const entry = docs[field.id];
      if (entry?.dataUrl) {
        payload[field.id] = entry.dataUrl;
        updatedSlots.push(field.id);
      }
    }

    setUploading(true);
    try {
      await uploadDistributorKycDocuments(referenceNumber, payload);
      onSuccess(updatedSlots);
    } catch (error) {
      console.error('KYC document save failed:', error);
      const reason = error instanceof Error ? error.message : String(error);
      setSubmitError(`Could not save your KYC documents: ${reason}`);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl bg-white border border-[#E5E5DF] p-5 sm:p-6 space-y-5"
    >
      <div className="space-y-1">
        <h5 className="font-display text-lg font-extrabold text-[#111111]">
          {isReupload && rejectedSlots.length > 0
            ? 'Re-upload Rejected KYC Document(s)'
            : 'Upload Required KYC Documents'}
        </h5>
        <p className="text-xs text-neutral-600">
          Select JPG, PNG, or WebP photos. Each image is automatically resized and compressed in your browser (under ~150 KB) for fast submission.
        </p>
      </div>

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="space-y-3.5">
        {fieldsToRender.map((field) => {
          const prepared = docs[field.id];
          const busy = Boolean(compressing[field.id]);
          const error = errors[field.id];
          const review = kycReviews[field.id];
          const inputId = `kyc_${field.id}`;

          return (
            <div key={field.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={inputId} className="text-sm font-semibold text-[#111111]">
                  {field.label} <span className="text-red-600">*</span>
                </label>
                {prepared && !busy && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready
                  </span>
                )}
              </div>

              {review?.status === 'rejected' && review.reason && (
                <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-900">
                  <strong className="font-bold">Rejection reason:</strong> {review.reason}
                </div>
              )}

              {busy ? (
                <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-[#FFF9D6] border border-[#FFD600] text-xs font-semibold text-[#111111]">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Compressing image for fast upload...</span>
                </div>
              ) : prepared ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={prepared.dataUrl}
                      alt={`${field.label} preview`}
                      className="w-11 h-11 rounded-lg object-cover border border-emerald-200 bg-white shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-900 truncate">{prepared.fileName}</p>
                      <p className="text-[11px] text-emerald-800 font-medium tabular-nums">
                        Compressed · {formatFileSize(prepared.approxBytes)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => handleRemoveFile(field.id)}
                    aria-label={`Remove ${field.label}`}
                    className="p-2 rounded-lg text-neutral-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor={inputId}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed transition-colors cursor-pointer ${
                    error
                      ? 'border-red-400 bg-red-50/40'
                      : 'border-[#C9C9C0] bg-[#F7F7F4] hover:border-[#111111] hover:bg-[#FFF9D6]/40'
                  }`}
                >
                  <UploadCloud className="w-5 h-5 text-[#111111] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#111111]">
                      {isReupload ? 'Choose corrected image' : 'Choose image'}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">{field.hint}</p>
                  </div>
                  <input
                    id={inputId}
                    type="file"
                    accept={KYC_UPLOAD_LIMITS.acceptAttr}
                    disabled={uploading}
                    onChange={(e) => void handleFileChange(field.id, e)}
                    className="sr-only"
                  />
                </label>
              )}

              {error && <p className="text-xs font-medium text-red-700">{error}</p>}
            </div>
          );
        })}
      </div>

      <button
        type="submit"
        disabled={uploading || isAnyCompressing}
        className="w-full py-3.5 px-6 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
      >
        {uploading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Saving KYC Documents...
          </>
        ) : (
          <>
            <UploadCloud className="w-4 h-4" />
            {isReupload && rejectedSlots.length > 0
              ? 'Submit Re-uploaded Documents'
              : 'Submit KYC Documents'}
          </>
        )}
      </button>
    </form>
  );
}
