import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

interface ChartModalProps {
  src: string;
  title: string;
  caption: string;
  onClose: () => void;
}

export function ChartModal({ src, title, caption, onClose }: ChartModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl rounded-2xl liquid-glass p-4 sm:p-6 animate-fade-in"
        style={{ background: "var(--glass-bg-solid)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-4 pb-3 border-b"
          style={{ borderColor: "var(--divider)" }}
        >
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{caption}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chart preview"
            className="rounded-xl glass-surface-subtle p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
        <div className="mt-4 max-h-[75vh] overflow-auto flex items-center justify-center rounded-xl bg-white/95 p-2.5 border border-white/20">
          <img src={src} alt={title} className="max-h-[70vh] w-auto object-contain rounded-lg" />
        </div>
      </div>
    </div>,
    document.body
  );
}
