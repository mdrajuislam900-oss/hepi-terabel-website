import { AlertCircle, CheckCircle2, FileCheck2, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { ChangeEvent, FormEvent, useState } from 'react';
import { KYC_UPLOAD_LIMITS } from '../config/appConfig';
import {
  KycDocSlot,
  KycFilesMap,
  uploadDistributorKycDocuments,
  validateKycFile,
} from '../lib/firebase';

interface KycUploadFormProps {
  referenceNumber: string;
  onSuccess: () => void;
}

const DOC_FIELDS: { id: KycDocSlot; label: string; hint: string }[] = [
  {
    id: 'aadhaar',
    label: 'Aadhaar Card (Front & Back)',
    hint: 'Combined image (JPG/PNG) or PDF showing both sides',
  },
  {
    id: 'pan',
    label: 'PAN Card',
    hint: 'Clear front photo (JPG/PNG) or PDF',
  },
  {
    id: 'voter',
    label: 'Voter ID Card',
    hint: 'Clear image (JPG/PNG) or PDF',
  },
  {
    id: 'education',
    label: 'Highest Education Certificate',
    hint: 'Marksheet or certificate (JPG/PNG or PDF)',
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function KycUploadForm({ referenceNumber, onSuccess }: KycUploadFormProps) {
  const [files, setFiles] = useState<Partial<KycFilesMap>>({});
  const [errors, setErrors] = useState<Partial<Record<KycDocSlot, string>>>({});
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleFileChange = (slot: KycDocSlot, event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    const validationError = validateKycFile(file);
    if (validationError) {
      setErrors((prev) => ({ ...prev, [slot]: validationError }));
      event.target.value = '';
      return;
    }

    setFiles((prev) => ({ ...prev, [slot]: file }));
    setErrors((prev) => ({ ...prev, [slot]: undefined }));
    setSubmitError(null);
  };

  const handleRemoveFile = (slot: KycDocSlot) => {
    setFiles((prev) => {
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
    for (const field of DOC_FIELDS) {
      const err = validateKycFile(files[field.id] ?? null);
      if (err) nextErrors[field.id] = err;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setUploading(true);
    setProgress(5);
    try {
      await uploadDistributorKycDocuments(
        referenceNumber,
        {
          aadhaar: files.aadhaar!,
          pan: files.pan!,
          voter: files.voter!,
          education: files.education!,
        },
        (pct) => setProgress(pct),
      );
      onSuccess();
    } catch (error) {
      console.error('KYC upload failed:', error);
      setSubmitError(
        'Could not upload your documents right now. Please ensure Firebase Storage is enabled for this project and try again.',
      );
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
          Upload Required KYC Documents
        </h5>
        <p className="text-xs text-neutral-600">
          Accepted formats: JPG, PNG, or PDF (max 5 MB each). Files are stored securely for team verification only.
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
        {DOC_FIELDS.map((field) => {
          const selectedFile = files[field.id];
          const error = errors[field.id];
          const inputId = `kyc_${field.id}`;

          return (
            <div key={field.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={inputId} className="text-sm font-semibold text-[#111111]">
                  {field.label} <span className="text-red-600">*</span>
                </label>
                {selectedFile && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready
                  </span>
                )}
              </div>

              {selectedFile ? (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileCheck2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-neutral-900 truncate">{selectedFile.name}</p>
                      <p className="text-[11px] text-neutral-600 tabular-nums">
                        {formatFileSize(selectedFile.size)}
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
                    <p className="text-xs font-bold text-[#111111]">Choose file</p>
                    <p className="text-[11px] text-neutral-500 truncate">{field.hint}</p>
                  </div>
                  <input
                    id={inputId}
                    type="file"
                    accept={KYC_UPLOAD_LIMITS.acceptAttr}
                    disabled={uploading}
                    onChange={(e) => handleFileChange(field.id, e)}
                    className="sr-only"
                  />
                </label>
              )}

              {error && <p className="text-xs font-medium text-red-700">{error}</p>}
            </div>
          );
        })}
      </div>

      {uploading && (
        <div className="space-y-1.5" role="status" aria-live="polite">
          <div className="flex items-center justify-between text-xs font-semibold text-[#111111]">
            <span>Uploading documents securely...</span>
            <span className="tabular-nums">{progress}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#EAEAE2] overflow-hidden">
            <div
              className="h-full bg-[#FFD600] transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={uploading}
        className="w-full py-3.5 px-6 rounded-xl bg-[#FFD600] hover:bg-[#F2C900] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed text-[#111111] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#111111]"
      >
        {uploading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Uploading KYC Documents...
          </>
        ) : (
          <>
            <UploadCloud className="w-4 h-4" />
            Submit KYC Documents
          </>
        )}
      </button>
    </form>
  );
}
