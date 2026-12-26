import React from 'react';

export interface SectionHeaderProps {
  title: string;
  icon: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: string;
  actions?: React.ReactNode;
  iconOverlay?: React.ReactNode;
  isLight?: boolean;
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  icon,
  subtitle,
  badge,
  actions,
  iconOverlay,
  isLight,
  className = '',
}) => {
  const lightMode =
    isLight !== undefined
      ? isLight
      : typeof document !== 'undefined' && document.body.classList.contains('black-text-mode');

  return (
    <header
      className={`w-full shrink-0 pr-32 sm:pr-36 py-1 flex flex-wrap items-center justify-between gap-3 bg-transparent border-0 shadow-none ${className}`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="relative flex items-center justify-center shrink-0">
          <div className="w-10 h-10 rounded-xl bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF5B1F] flex items-center justify-center">
            {icon}
          </div>
          {iconOverlay}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1
              className={`font-heading text-[34px] sm:text-[40px] leading-[0.9] tracking-[0.04em] truncate ${
                lightMode ? 'text-zinc-950' : 'text-white'
              }`}
              style={{ fontWeight: 700 }}
            >
              {title}
            </h1>
            {badge && (
              <span
                className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border shrink-0 ${
                  lightMode
                    ? 'bg-[#FF5B1F]/10 border-[#FF5B1F]/25 text-[#C2410C]'
                    : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/30 text-[#FF8A5B]'
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <div
              className={`font-content flex items-center gap-1.5 text-[12px] mt-1 ${
                lightMode ? 'text-zinc-600' : 'text-zinc-400'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5B1F] shadow-[0_0_6px_rgba(255,91,31,0.7)] shrink-0" />
              <div className="flex items-center gap-2 truncate">{subtitle}</div>
            </div>
          )}
        </div>
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </header>
  );
};
