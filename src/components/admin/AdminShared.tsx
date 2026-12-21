import { Check, Copy } from 'lucide-react';

export async function copyAdminText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
    return true;
  } catch {
    return false;
  }
}

export function AdminCopyButton({
  value,
  label,
  id,
  copiedKey,
  onCopied,
}: {
  value: string;
  label: string;
  id: string;
  copiedKey: string | null;
  onCopied: (id: string) => void;
}) {
  const isCopied = copiedKey === id;
  return (
    <button
      type="button"
      onClick={() => {
        void copyAdminText(value).then((ok) => {
          if (ok) onCopied(id);
        });
      }}
      title={`Copy ${label}`}
      aria-label={`Copy ${label}`}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-neutral-100 hover:bg-[#FFD600] text-neutral-700 hover:text-[#111111] text-[11px] font-bold transition-colors shrink-0 cursor-pointer"
    >
      {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
      {isCopied ? 'Copied' : 'Copy'}
    </button>
  );
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
