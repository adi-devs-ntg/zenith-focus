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
 * 🌟 1 to 10 Glassmorphism & Opacity Scaling System
 * Scales consistently across both Light Theme (isBlackText = true) and Dark Theme (isBlackText = false)
 * - Point 1: Full Transparent (0% opacity, 0 blur)
 * - Points 2-4: Translucent (Soft subtle sheen)
 * - Points 5-7: Bit Translucent (Rich Frosted Glassmorphism)
 * - Points 8-10: Dense / Solid Opaque
 */
export const getGlassStyles = (
  glassLevel: number = 1,
  isBlackText: boolean = false
): GlassStyles => {
  const lvl = Math.max(1, Math.min(10, Math.round(glassLevel)));

  // Alphas and Blurs for 10 points
  const darkPopupAlphas = [0, 0.12, 0.24, 0.38, 0.52, 0.68, 0.80, 0.88, 0.95, 1.0];
  const lightPopupAlphas = [0, 0.22, 0.38, 0.52, 0.68, 0.80, 0.88, 0.94, 0.98, 1.0];
  const blurPixels = [0, 8, 12, 16, 20, 24, 28, 24, 12, 0];
  const borderAlphas = [0.10, 0.12, 0.14, 0.16, 0.18, 0.20, 0.22, 0.25, 0.28, 0.30];

  // Inner card backgrounds
  const darkCardAlphas = [0, 0.03, 0.04, 0.06, 0.08, 0.11, 0.14, 0.18, 0.24, 0.32];
  const lightCardAlphas = [0, 0.04, 0.08, 0.15, 0.28, 0.48, 0.68, 0.82, 0.92, 1.0];

  const popupAlpha = isBlackText ? lightPopupAlphas[lvl - 1] : darkPopupAlphas[lvl - 1];
  const blur = blurPixels[lvl - 1];
  const bAlpha = borderAlphas[lvl - 1];
  const cardAlpha = isBlackText ? lightCardAlphas[lvl - 1] : darkCardAlphas[lvl - 1];

  const isFullTransparent = lvl === 1;

  // Outer Popup Container Style
  const popupStyle: React.CSSProperties = isFullTransparent
    ? {
        backgroundColor: 'transparent',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        borderColor: isBlackText ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.10)',
        boxShadow: 'none',
      }
    : {
        backgroundColor: isBlackText
          ? `rgba(255, 255, 255, ${popupAlpha})`
          : `rgba(18, 15, 13, ${popupAlpha})`,
        backdropFilter: blur > 0 ? `blur(${blur}px)` : 'none',
        WebkitBackdropFilter: blur > 0 ? `blur(${blur}px)` : 'none',
        borderColor: isBlackText
          ? `rgba(0, 0, 0, ${bAlpha})`
          : `rgba(255, 255, 255, ${bAlpha})`,
        boxShadow: lvl <= 3
          ? 'none'
          : isBlackText
          ? '0 4px 14px rgba(0, 0, 0, 0.05)'
          : '0 8px 24px rgba(0, 0, 0, 0.35), 0 0 28px rgba(255, 91, 31, 0.06)',
      };

  // Capsule Button Style
  const buttonStyle = (isOpen: boolean): React.CSSProperties => {
    if (isFullTransparent) {
      return {
        backgroundColor: isOpen
          ? (isBlackText ? 'rgba(255, 91, 31, 0.10)' : 'rgba(255, 91, 31, 0.12)')
          : 'transparent',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        borderColor: isBlackText
          ? (isOpen ? 'rgba(0, 0, 0, 0.35)' : 'rgba(0, 0, 0, 0.16)')
          : (isOpen ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.16)'),
      };
    }
    const bBlur = Math.min(blur, 16);
    return {
      backgroundColor: isBlackText
        ? `rgba(255, 255, 255, ${isOpen ? Math.min(0.96, popupAlpha + 0.18) : Math.max(0.20, popupAlpha * 0.75)})`
        : `rgba(18, 15, 13, ${isOpen ? Math.min(0.96, popupAlpha + 0.18) : Math.max(0.20, popupAlpha * 0.75)})`,
      backdropFilter: bBlur > 0 ? `blur(${bBlur}px)` : 'none',
      WebkitBackdropFilter: bBlur > 0 ? `blur(${bBlur}px)` : 'none',
      borderColor: isBlackText
        ? (isOpen ? 'rgba(0, 0, 0, 0.40)' : `rgba(0, 0, 0, ${bAlpha})`)
        : (isOpen ? 'rgba(255, 255, 255, 0.40)' : `rgba(255, 255, 255, ${bAlpha})`),
      boxShadow: isOpen
        ? (isBlackText ? '0 2px 10px rgba(234, 88, 12, 0.10)' : '0 2px 14px rgba(255, 91, 31, 0.16)')
        : 'none',
    };
  };

  // Inner Child Cards Style
  const cardStyle: React.CSSProperties = isFullTransparent
    ? {
        backgroundColor: 'transparent',
        borderColor: isBlackText ? 'rgba(0, 0, 0, 0.10)' : 'rgba(255, 255, 255, 0.10)',
      }
    : {
        backgroundColor: isBlackText
          ? (lvl >= 8 ? `rgba(244, 244, 246, ${cardAlpha})` : `rgba(255, 255, 255, ${cardAlpha})`)
          : `rgba(255, 91, 31, ${Math.min(0.08, cardAlpha * 0.35)})`,
        borderColor: isBlackText
          ? `rgba(0, 0, 0, ${Math.max(0.08, bAlpha * 0.75)})`
          : `rgba(255, 255, 255, ${Math.max(0.08, bAlpha * 0.75)})`,
        boxShadow: lvl >= 5 && isBlackText ? '0 2px 8px rgba(0,0,0,0.04)' : undefined,
      };

  // Active / Highlighted Card Style
  const activeCardStyle: React.CSSProperties = {
    backgroundColor: isBlackText
      ? 'rgba(255, 91, 31, 0.08)'
      : 'rgba(255, 91, 31, 0.10)',
    borderColor: isBlackText
      ? 'rgba(0, 0, 0, 0.20)'
      : 'rgba(255, 255, 255, 0.22)',
    boxShadow: isBlackText ? 'none' : '0 0 18px rgba(255, 91, 31, 0.08)',
  };

  // Subtle Pill / Badge Style
  const subtleBadgeStyle: React.CSSProperties = isFullTransparent
    ? {
        backgroundColor: 'transparent',
        borderColor: isBlackText ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.10)',
      }
    : {
        backgroundColor: isBlackText
          ? `rgba(255, 91, 31, ${Math.min(0.14, 0.05 + lvl * 0.008)})`
          : `rgba(255, 91, 31, ${Math.min(0.16, 0.06 + lvl * 0.009)})`,
        borderColor: isBlackText
          ? `rgba(0, 0, 0, ${Math.min(0.20, 0.08 + lvl * 0.01)})`
          : `rgba(255, 255, 255, ${Math.min(0.20, 0.08 + lvl * 0.01)})`,
      };

  const description =
    lvl === 1
      ? 'Point 1: Full Transparent (0% Opacity)'
      : lvl <= 4
      ? `Point ${lvl}: Translucent (Soft Sheen)`
      : lvl <= 7
      ? `Point ${lvl}: Bit Translucent (Frosted Glass)`
      : lvl <= 9
      ? `Point ${lvl}: Dense Frosted Glass`
      : 'Point 10: Solid Opaque (100%)';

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
