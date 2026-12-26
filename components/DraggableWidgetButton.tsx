import React, { useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useMotionValue } from 'framer-motion';
import { GripVertical } from 'lucide-react';
import { getGlassStyles } from '../utils/glass';

export interface DraggableWidgetButtonProps {
  id: string;
  title: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badge?: string | number | React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  onClose?: () => void;
  defaultPosition: {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
  };
  align?: 'left' | 'right';
  popupWidth?: string;
  popupHeight?: string;
  hideScrollbar?: boolean;
  isBlackText?: boolean;
  isGlass?: boolean;
  glassLevel?: number; // 1 to 10 points opacity & glassmorphism scale
  children: React.ReactNode;
  keepMounted?: boolean;
  dragConstraintsRef?: React.RefObject<any>;
}

export const DraggableWidgetButton: React.FC<DraggableWidgetButtonProps> = ({
  id,
  title,
  icon: Icon,
  badge,
  isOpen,
  onToggle,
  onClose,
  defaultPosition,
  align = 'left',
  popupWidth = 'w-[380px]',
  popupHeight,
  hideScrollbar = false,
  isBlackText = false,
  isGlass = false,
  glassLevel,
  children,
  keepMounted = false,
  dragConstraintsRef,
}) => {
  const isDraggingRef = useRef(false);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Load saved coordinate offset
  const readSavedPos = () => {
    try {
      const saved = localStorage.getItem(`zenith_pos_${id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { x: Number(parsed.x) || 0, y: Number(parsed.y) || 0 };
      }
    } catch {}
    return { x: 0, y: 0 };
  };
  const savedPos = readSavedPos();

  // useMotionValue provides 60fps/120fps hardware-accelerated fluid drag
  const x = useMotionValue(savedPos.x);
  const y = useMotionValue(savedPos.y);

  const clampToContainer = useCallback(() => {
    const btn = buttonRef.current;
    const container = dragConstraintsRef?.current;
    if (!btn || !container) return;
    const bRect = btn.getBoundingClientRect();
    const cRect = container.getBoundingClientRect();
    if (cRect.width === 0 || cRect.height === 0) return;

    let dx = 0;
    let dy = 0;
    if (bRect.left < cRect.left) dx = cRect.left - bRect.left;
    else if (bRect.right > cRect.right) dx = cRect.right - bRect.right;

    if (bRect.top < cRect.top) dy = cRect.top - bRect.top;
    else if (bRect.bottom > cRect.bottom) dy = cRect.bottom - bRect.bottom;

    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
      x.set(x.get() + dx);
      y.set(y.get() + dy);
    }
  }, [dragConstraintsRef, x, y]);

  // Re-sync saved position on mount / id change and keep within container bounds on resize
  useEffect(() => {
    const pos = readSavedPos();
    x.set(pos.x);
    y.set(pos.y);

    const rafId = requestAnimationFrame(clampToContainer);
    const container = dragConstraintsRef?.current;
    const observer = container ? new ResizeObserver(clampToContainer) : null;
    if (container && observer) observer.observe(container);
    window.addEventListener('resize', clampToContainer);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', clampToContainer);
    };
  }, [id, dragConstraintsRef, clampToContainer, x, y]);

  const persistPosition = () => {
    try {
      const nextX = x.get();
      const nextY = y.get();
      if (Number.isFinite(nextX) && Number.isFinite(nextY)) {
        localStorage.setItem(`zenith_pos_${id}`, JSON.stringify({ x: nextX, y: nextY }));
      }
    } catch {}
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    isDraggingRef.current = false;
  };

  const handleDragStart = () => {
    isDraggingRef.current = true;
  };

  const handleDrag = (_: any, info: any) => {
    if (Math.hypot(info.offset.x, info.offset.y) > 4) {
      isDraggingRef.current = true;
    }
    persistPosition();
  };

  const handleDragEnd = () => {
    persistPosition();

    // Allow click event loop to inspect drag status before clearing
    setTimeout(() => {
      isDraggingRef.current = false;
      pointerStartRef.current = null;
    }, 60);
  };

  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    // If actual drag occurred, do not toggle
    if (isDraggingRef.current) return;

    if (pointerStartRef.current) {
      const dist = Math.hypot(
        e.clientX - pointerStartRef.current.x,
        e.clientY - pointerStartRef.current.y
      );
      if (dist > 5) return;
    }

    // Clean toggle on genuine click
    onToggle();
  };

  // Close on Escape when open
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onClose) onClose();
        else onToggle();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onToggle]);

  const stylePosition: React.CSSProperties = {
    position: 'absolute',
    top: defaultPosition.top,
    bottom: defaultPosition.bottom,
    left: defaultPosition.left,
    right: defaultPosition.right,
    zIndex: isOpen ? 60 : 40,
  };

  // 🌟 Unified 1 to 10 Glassmorphism & Opacity Styling
  const effectiveLevel = glassLevel ?? (isGlass ? 6 : 1);
  const { popupStyle, buttonStyle } = getGlassStyles(effectiveLevel, isBlackText);

  return (
    <motion.div
      drag
      dragConstraints={dragConstraintsRef}
      dragElastic={0.06}
      dragMomentum={false}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      style={{
        ...stylePosition,
        x,
        y,
      }}
      className="pointer-events-auto select-none"
    >
      {/* 🌟 CAPSULE BUTTON (TOGGLES OPEN/CLOSE SMOOTHLY ON CLICK, DRAGGABLE) */}
      <button
        ref={buttonRef}
        type="button"
        onPointerDown={handlePointerDown}
        onClick={handleButtonClick}
        title={`Drag to reposition • Click to ${isOpen ? 'close' : 'open'} ${title}`}
        style={buttonStyle(isOpen)}
        className={`group relative flex items-center gap-2.5 px-4 py-2 rounded-full cursor-grab active:cursor-grabbing border transition-all duration-200 ${
          isBlackText ? 'text-slate-900' : 'text-zinc-200 hover:text-white'
        } ${isOpen ? (isBlackText ? 'ring-1 ring-black/20' : 'ring-1 ring-white/20') : ''}`}
      >
        {/* Grip Handle */}
        <GripVertical
          size={13}
          className={`shrink-0 transition-colors pointer-events-none ${
            isBlackText ? 'text-zinc-400 group-hover:text-orange-600' : 'text-zinc-500 group-hover:text-[#FF8A5B]'
          }`}
        />

        {/* Component Icon */}
        <span
          className={`shrink-0 transition-colors pointer-events-none ${
            isOpen 
              ? (isBlackText ? 'text-orange-600' : 'text-[#FF7A45]')
              : (isBlackText ? 'text-slate-800 group-hover:text-orange-600' : 'text-zinc-300 group-hover:text-[#FF8A5B]')
          }`}
        >
          <Icon size={14} />
        </span>

        {/* Title */}
        <span className={`font-heading text-[16px] leading-none uppercase pointer-events-none ${isBlackText ? 'text-slate-900' : 'text-zinc-100'}`}>
          {title}
        </span>

        {/* Status Badge */}
        {badge !== undefined && (
          <span
            className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 border pointer-events-none ${
              isOpen
                ? (isBlackText ? 'bg-orange-500/10 text-orange-700 border-black/15 font-bold' : 'bg-[#FF5B1F]/15 text-[#FF8A5B] border-white/20 font-medium')
                : (isBlackText ? 'bg-black/[0.06] text-slate-800 border-black/15 font-semibold' : 'bg-white/[0.06] text-zinc-300 border-white/10 font-normal')
            }`}
          >
            {badge}
          </span>
        )}

        {/* Active Dot */}
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 transition-all pointer-events-none ${
            isOpen
              ? (isBlackText ? 'bg-orange-600 scale-110' : 'bg-[#FF5B1F] shadow-[0_0_8px_rgba(255,91,31,0.75)] scale-110')
              : (isBlackText ? 'bg-zinc-400' : 'bg-zinc-600')
          }`}
        />
      </button>

      {/* 🌟 TRANSPARENT GLASS POPUP (SMOOTH ANIMATION, HIGH-PRECISION CONTEXT) */}
      {keepMounted ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={popupStyle}
          className={`${
            isOpen ? 'flex' : 'hidden'
          } absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-3 z-50 ${popupWidth} ${popupHeight || ''} rounded-3xl overflow-hidden border p-4 flex-col transition-[background-color,border-color,box-shadow] duration-200 ${
            isBlackText ? 'text-slate-900' : 'text-zinc-100'
          }`}
        >
          <div className={`w-full font-content ${popupHeight ? 'h-full flex-1 min-h-0' : 'max-h-[72vh]'} overflow-y-auto ${hideScrollbar ? 'no-scrollbar' : 'custom-scrollbar'} flex flex-col`}>
            {children}
          </div>
        </div>
      ) : (
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-3 z-50 ${popupWidth} ${popupHeight || ''} flex flex-col`}
            >
              <div
                style={popupStyle}
                className={`w-full h-full rounded-3xl overflow-hidden border p-4 flex flex-col transition-[background-color,border-color,box-shadow] duration-200 ${
                  isBlackText ? 'text-slate-900' : 'text-zinc-100'
                }`}
              >
                <div className={`w-full font-content ${popupHeight ? 'h-full flex-1 min-h-0' : 'max-h-[72vh]'} overflow-y-auto ${hideScrollbar ? 'no-scrollbar' : 'custom-scrollbar'} flex flex-col`}>
                  {children}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </motion.div>
  );
};
