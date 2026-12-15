import { X } from 'lucide-react';

export interface ToastNotice {
  id: string;
  kicker: string;
  title: string;
  detail: string;
  tone: 'brass' | 'crimson' | 'parchment';
}

interface TelegramToastStackProps {
  toasts: ToastNotice[];
  onDismiss: (id: string) => void;
}

/**
 * Telegram / Bounty Toasts (Top-Right):
 * Ink-black western dispatch banners with burnished brass hairline rules and ink-bleed entrance.
 */
export function TelegramToastStack({ toasts, onDismiss }: TelegramToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Frontier Dispatches"
      data-testid="telegram-toast-stack"
      className="fixed top-5 right-5 z-50 flex flex-col gap-2.5 w-[min(340px,calc(100vw-32px))] pointer-events-none"
    >
      {toasts.map((toast) => {
        const accentColor =
          toast.tone === 'crimson'
            ? '#B81D24'
            : toast.tone === 'parchment'
              ? '#E6D9BE'
              : '#C89F5D';

        return (
          <div
            key={toast.id}
            data-interactive-region={`toast-${toast.id}`}
            data-testid="telegram-toast"
            className="toast-ink-enter pointer-events-auto relative bg-[#11100E]/96 text-[#E6D9BE] px-4 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.85)] border border-[#C89F5D]/35"
          >
            {/* Top & bottom burnished brass hairline rules */}
            <span
              aria-hidden="true"
              className="absolute top-[4px] inset-x-2 h-[1px]"
              style={{ backgroundColor: accentColor, opacity: 0.65 }}
            />
            <span
              aria-hidden="true"
              className="absolute bottom-[4px] inset-x-2 h-[1px]"
              style={{ backgroundColor: accentColor, opacity: 0.45 }}
            />

            <div className="flex items-start justify-between gap-2 pt-1 pb-0.5">
              <div className="min-w-0 flex-1">
                <p
                  className="font-heading text-[10px] font-bold tracking-[0.18em] uppercase"
                  style={{ color: accentColor }}
                >
                  {toast.kicker}
                </p>
                <p className="mt-0.5 font-display text-[15px] leading-snug text-[#E6D9BE] truncate">
                  {toast.title}
                </p>
                <p className="mt-0.5 font-serif italic text-[13px] leading-snug text-[#C4B79E]">
                  {toast.detail}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label={`Dismiss ${toast.title}`}
                className="shrink-0 w-7 h-7 flex items-center justify-center text-[#C89F5D]/75 hover:text-[#E6D9BE] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
