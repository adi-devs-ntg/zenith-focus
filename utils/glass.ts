import React from 'react';

export interface GlassStyles {
  lvl: number;
  isBlackText: boolean;
  popupStyle: React.CSSProperties;
  buttonStyle: (isOpen: boolean) => React.CSSProperties;
  cardStyle: React.CSSProperties;
  activeCardStyle: React.CSSProperties;
  subtleBadgeStyle: React.CSSProperties;
  description: string;
}

/**
 * 1 to 10 Glassmorphism & Opacity Scaling System
 * Neutral smoked dark glass + clean frosted white light glass, driven by `--accent-rgb`.
 */
export const getGlassStyles = (
  glassLevel: number = 5,
  isBlackText: boolean = false
): GlassStyles => {
  const lvl = Math.max(1, Math.min(10, Math.round(glassLevel)));

  const darkPopupAlphas = [0, 0.16, 0.26, 0.36, 0.46, 0.56, 0.66, 0.76, 0.86, 0.96];
  const lightPopupAlphas = [0, 0.22, 0.34, 0.44, 0.55, 0.66, 0.76, 0.84, 0.92, 0.98];
  const blurPixels = [0, 6, 10, 13, 16, 19, 21, 22, 24, 24];
  const satScale = [100, 120, 130, 140, 150, 160, 168, 174, 178, 180];
  const borderAlphas = [0.08, 0.09, 0.10, 0.11, 0.12, 0.13, 0.14, 0.16, 0.18, 0.20];

  const darkCardAlphas = [0, 0.03, 0.04, 0.05, 0.06, 0.08, 0.10, 0.12, 0.15, 0.18];
  const lightCardAlphas = [0, 0.14, 0.24, 0.34, 0.46, 0.58, 0.70, 0.80, 0.90, 0.98];

  const popupAlpha = isBlackText ? lightPopupAlphas[lvl - 1] : darkPopupAlphas[lvl - 1];
  const blur = blurPixels[lvl - 1];
  const sat = satScale[lvl - 1];
  const bAlpha = borderAlphas[lvl - 1];
  const cardAlpha = isBlackText ? lightCardAlphas[lvl - 1] : darkCardAlphas[lvl - 1];

  const isFullTransparent = lvl === 1;
  const backdrop = blur > 0 ? `blur(${blur}px) saturate(${sat}%)` : 'none';

  const popupStyle: React.CSSProperties = isFullTransparent
    ? {
        backgroundColor: 'transparent',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        borderColor: isBlackText ? 'rgba(15, 15, 18, 0.12)' : 'rgba(255, 255, 255, 0.10)',
        boxShadow: 'none',
      }
    : {
        backgroundColor: isBlackText
          ? `rgba(255, 255, 255, ${popupAlpha})`
          : `rgba(14, 14, 16, ${popupAlpha})`,
        backdropFilter: backdrop,
        WebkitBackdropFilter: backdrop,
        borderColor: isBlackText
          ? `rgba(15, 15, 18, ${bAlpha})`
          : `rgba(255, 255, 255, ${bAlpha})`,
        boxShadow:
          lvl <= 2
            ? 'none'
            : isBlackText
            ? `0 8px 24px rgba(15, 15, 20, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.85)`
            : `0 12px 32px rgba(0, 0, 0, 0.40), inset 0 1px 0 rgba(255, 255, 255, 0.12)`,
      };

  const buttonStyle = (isOpen: boolean): React.CSSProperties => {
    if (isFullTransparent) {
      return {
        backgroundColor: isOpen ? 'rgb(var(--accent-rgb) / 0.12)' : 'transparent',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        borderColor: isBlackText
          ? (isOpen ? 'rgba(15, 15, 18, 0.30)' : 'rgba(15, 15, 18, 0.14)')
          : (isOpen ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.14)'),
      };
    }
    const bBlur = Math.min(blur, 18);
    const bFilter = bBlur > 0 ? `blur(${bBlur}px) saturate(${sat}%)` : 'none';
    return {
      backgroundColor: isBlackText
        ? `rgba(255, 255, 255, ${isOpen ? Math.min(0.96, popupAlpha + 0.18) : Math.max(0.24, popupAlpha * 0.8)})`
        : `rgba(14, 14, 16, ${isOpen ? Math.min(0.92, popupAlpha + 0.18) : Math.max(0.24, popupAlpha * 0.8)})`,
      backdropFilter: bFilter,
      WebkitBackdropFilter: bFilter,
      borderColor: isBlackText
        ? (isOpen ? 'rgb(var(--accent-rgb) / 0.38)' : `rgba(15, 15, 18, ${bAlpha})`)
        : (isOpen ? 'rgb(var(--accent-rgb) / 0.42)' : `rgba(255, 255, 255, ${bAlpha})`),
      boxShadow: isOpen ? '0 4px 16px rgb(var(--accent-rgb) / 0.18)' : 'none',
    };
  };

  // Neutral inner card tint (zero orange/brown muddiness, zero nested blur stacking)
  const cardStyle: React.CSSProperties = isFullTransparent
    ? {
        backgroundColor: 'transparent',
        borderColor: isBlackText ? 'rgba(15, 15, 18, 0.10)' : 'rgba(255, 255, 255, 0.08)',
      }
    : {
        backgroundColor: isBlackText
          ? `rgba(255, 255, 255, ${cardAlpha})`
          : `rgba(255, 255, 255, ${cardAlpha})`,
        borderColor: isBlackText
          ? `rgba(15, 15, 18, ${Math.max(0.08, bAlpha * 0.85)})`
          : `rgba(255, 255, 255, ${Math.max(0.07, bAlpha * 0.8)})`,
        boxShadow: lvl >= 5 && isBlackText ? '0 2px 8px rgba(15, 15, 20, 0.04)' : undefined,
      };

  const activeCardStyle: React.CSSProperties = {
    backgroundColor: isBlackText
      ? 'rgb(var(--accent-rgb) / 0.09)'
      : 'rgb(var(--accent-rgb) / 0.12)',
    borderColor: 'rgb(var(--accent-rgb) / 0.35)',
    boxShadow: isBlackText ? 'none' : '0 0 18px rgb(var(--accent-rgb) / 0.12)',
  };

  const subtleBadgeStyle: React.CSSProperties = isFullTransparent
    ? {
        backgroundColor: 'transparent',
        borderColor: isBlackText ? 'rgba(15, 15, 18, 0.12)' : 'rgba(255, 255, 255, 0.10)',
      }
    : {
        backgroundColor: `rgb(var(--accent-rgb) / ${Math.min(0.16, 0.06 + lvl * 0.008)})`,
        borderColor: isBlackText
          ? `rgba(15, 15, 18, ${Math.min(0.18, 0.08 + lvl * 0.008)})`
          : `rgba(255, 255, 255, ${Math.min(0.18, 0.08 + lvl * 0.008)})`,
      };

  const description =
    lvl === 1
      ? 'Level 1: Full Transparent (0% blur)'
      : lvl <= 4
      ? `Level ${lvl}: Soft Translucent Sheen`
      : lvl <= 7
      ? `Level ${lvl}: Crisp Frosted Glass`
      : lvl <= 9
      ? `Level ${lvl}: Dense Frosted Glass`
      : 'Level 10: Solid Opaque (100%)';

  return {
    lvl,
    isBlackText,
    popupStyle,
    buttonStyle,
    cardStyle,
    activeCardStyle,
    subtleBadgeStyle,
    description,
  };
};
