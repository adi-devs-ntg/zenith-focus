import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export type PopupAccent = 'neon' | 'danger' | 'warning' | 'info' | 'neutral';
export type PopupSize = 'xs' | 'sm' | 'md' | 'lg';

interface PopupShellProps {
  children: React.ReactNode;
  accent?: PopupAccent;
  size?: PopupSize;
  zIndexClass?: string;
  onClose?: () => void;
  closeOnBackdrop?: boolean;
  disableEscapeClose?: boolean;
  showCloseButton?: boolean;
  className?: string;
}

const SIZE_REM: Record<PopupSize, number> = {
  xs: 20,
  sm: 24,
  md: 28,
  lg: 32,
};

const ACCENT_BAR_CLASSES: Record<PopupAccent, string> = {
  neon: 'bg-[#FF5B1F]',
  danger: 'bg-[#FF5B1F]',
  warning: 'bg-amber-500',
  info: 'bg-sky-500',
  neutral: 'bg-[#FF5B1F]/60',
};

export const POPUP_BADGE_CLASSES: Record<PopupAccent, string> = {
  neon: 'bg-[#FF5B1F]/15 text-[#FF7A45] border-[#FF5B1F]/35',
  danger: 'bg-[#FF5B1F]/15 text-[#FF7A45] border-[#FF5B1F]/35',
  warning: 'bg-amber-500/12 text-amber-500 border-amber-500/30',
  info: 'bg-sky-500/12 text-sky-500 border-sky-500/30',
  neutral: 'popup-surface',
};

export const POPUP_PRIMARY_BTN_CLASSES: Record<PopupAccent, string> = {
  neon: 'bg-[#FF5B1F] text-white hover:bg-[#FF7138] shadow-[0_0_20px_rgba(255,91,31,0.38)]',
  danger: 'bg-[#FF5B1F] text-white hover:bg-[#FF7138] shadow-[0_0_20px_rgba(255,91,31,0.38)]',
  warning: 'bg-amber-500 text-black hover:bg-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.2)]',
  info: 'bg-sky-500 text-white hover:bg-sky-400 shadow-[0_0_20px_rgba(14,165,233,0.2)]',
  neutral: 'bg-[#FF5B1F] text-white hover:bg-[#FF7138]',
};

export const PopupShell: React.FC<PopupShellProps> = ({
  children,
  accent = 'neutral',
  size = 'md',
  zIndexClass = 'z-[100]',
  onClose,
  closeOnBackdrop = true,
  disableEscapeClose = false,
  showCloseButton = false,
  className = '',
}) => {
  useEffect(() => {
    if (!onClose || !closeOnBackdrop || disableEscapeClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, closeOnBackdrop, disableEscapeClose]);

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} popup-backdrop flex items-center justify-center p-4 sm:p-6 animate-fadeIn`}
      onClick={(e) => {
        if (closeOnBackdrop && onClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`popup-card preserve-case-scope w-full rounded-3xl p-6 sm:p-7 relative overflow-hidden flex flex-col max-h-[90vh] ${className}`}
        style={{ maxWidth: `min(92vw, calc(${SIZE_REM[size]}rem * var(--popup-scale, 1)))` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`absolute top-0 left-0 right-0 h-[2px] ${ACCENT_BAR_CLASSES[accent]}`} />

        {showCloseButton && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 p-2 rounded-xl popup-surface popup-surface-hover popup-muted transition-colors cursor-pointer z-20"
          >
            <X size={16} />
          </button>
        )}

        {children}
      </div>
    </div>
  );
};
