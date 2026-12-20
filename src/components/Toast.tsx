import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      className="no-print fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100%-2.5rem)]"
      role="status"
      aria-live="polite"
    >
      <div
        className={`flex items-start gap-3 px-4 py-3 rounded-xl border bg-white shadow-lg ${
          isError ? 'border-[#B91C1C]/30' : 'border-[#0F766E]/30'
        }`}
      >
        {isError ? (
          <AlertCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
        )}
        <p className="text-sm text-[#10231F] flex-1">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-[#52645F] hover:text-[#10231F] p-0.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
