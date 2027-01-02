import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Flame,
  LogOut,
  Moon,
  Pencil,
  Settings,
  ShieldBan,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { Rank, User, UserStats } from '../types';
import { formatGoalDuration } from '../utils/growth';

interface ProfileMenuProps {
  user: User | null;
  stats: UserStats;
  isLight: boolean;
  onUpdateName: (name: string) => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
}

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const ProfileMenu: React.FC<ProfileMenuProps> = ({
  user,
  stats,
  isLight,
  onUpdateName,
  onToggleTheme,
  onOpenSettings,
  onSignOut,
}) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const rawName = (user?.name || stats.userProfile?.name || '').trim();
  const displayName = rawName && rawName !== 'Alex' ? rawName : 'Operator';
  const email = user?.email || stats.userProfile?.email || 'Local workspace';
  const isLocal = !user?.id || user.id === 'local-operator';
  const avatarUrl = (user?.avatar || stats.userProfile?.avatar || '').trim();

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    const onOnline = () => setAvatarFailed(false);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    if (!open) {
      setEditing(false);
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const startEdit = () => {
    setDraftName(displayName === 'Operator' ? '' : displayName);
    setEditing(true);
  };

  const commitName = () => {
    const clean = draftName.trim();
    if (!clean) return;
    onUpdateName(clean);
    setEditing(false);
  };

  const totalFocusLabel = formatGoalDuration((stats.totalFocusSeconds || 0) / 60);
  const rankLabel = stats.rank || Rank.STABLE;

  const surfaceClass = isLight
    ? 'bg-white border-zinc-200 text-zinc-900 shadow-[0_20px_50px_rgba(0,0,0,0.14)]'
    : 'bg-[#120F0D]/95 border-white/15 text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-2xl';
  const subtleClass = isLight ? 'text-zinc-500' : 'text-zinc-400';
  const tileClass = isLight
    ? 'bg-zinc-50 border-zinc-200/80'
    : 'bg-white/[0.04] border-white/[0.08]';
  const actionClass = isLight
    ? 'text-zinc-700 hover:bg-zinc-100'
    : 'text-zinc-200 hover:bg-white/[0.07]';

  const renderAvatar = (textSizeClass: string) =>
    avatarUrl && !avatarFailed ? (
      <img
        src={avatarUrl}
        alt={displayName}
        referrerPolicy="no-referrer"
        onError={() => setAvatarFailed(true)}
        className="w-full h-full object-cover"
      />
    ) : (
      <span
        style={{
          color: 'var(--accent-on)',
          backgroundImage: 'linear-gradient(135deg, var(--accent-grad-to), var(--accent-grad-from))',
        }}
        className={`w-full h-full flex items-center justify-center font-bold tracking-[0.04em] ${textSizeClass}`}
      >
        {getInitials(displayName)}
      </span>
    );

  return (
    <div
      ref={wrapperRef}
      style={{ fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif' }}
      className="relative flex flex-col items-center preserve-case-scope font-sans"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={displayName}
        aria-label="Open profile menu"
        aria-expanded={open}
        className="group relative flex items-center justify-center w-12 h-12 p-[2px] rounded-full transition-all duration-200 hover:scale-[1.07] active:scale-[0.96] cursor-pointer focus:outline-none"
        style={{
          boxShadow: open ? '0 0 18px var(--accent-glow)' : undefined,
        }}
      >
        {/* Subtle rotating conic-gradient accent ring (solid accent when open) */}
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-full ${open ? '' : 'profile-ring-spin'}`}
          style={{
            background: open
              ? 'var(--accent)'
              : 'conic-gradient(from 0deg, var(--accent) 0deg, rgb(var(--accent-rgb) / 0.25) 140deg, transparent 220deg, var(--accent) 360deg)',
          }}
        />
        {/* Hover halo ring */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-0.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          style={{ boxShadow: '0 0 18px var(--accent-glow)' }}
        />
        {/* Crisp 2px inner gap ring + avatar fill */}
        <span
          className={`relative z-10 block w-full h-full p-[2px] rounded-full ${
            isLight ? 'bg-[#f4f4f5]' : 'bg-[#09090b]'
          }`}
        >
          <span className="block w-full h-full rounded-full overflow-hidden">
            {renderAvatar('text-sm')}
          </span>
        </span>
        {/* Small live breathing status dot in bottom-right corner */}
        <span
          aria-hidden="true"
          className={`profile-status-breathe absolute bottom-0 right-0 z-20 w-3 h-3 rounded-full border-2 ${
            isLight ? 'border-[#f4f4f5]' : 'border-[#09090b]'
          }`}
          style={{ backgroundColor: 'var(--accent)' }}
        />
      </button>

      {open && (
        <div
          className={`absolute left-16 bottom-0 w-72 rounded-2xl border p-4 z-[90] space-y-4 font-sans ${surfaceClass}`}
        >
          {/* Header: avatar + name/edit + email */}
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-full overflow-hidden shrink-0 ring-2"
              style={{ ['--tw-ring-color' as string]: 'rgb(var(--accent-rgb) / 0.4)' }}
            >
              {renderAvatar('text-sm')}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              {editing ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitName();
                      if (e.key === 'Escape') setEditing(false);
                    }}
                    placeholder="Your name"
                    className={`w-full min-w-0 px-2.5 py-1 rounded-lg border text-xs font-medium outline-none ${
                      isLight
                        ? 'bg-zinc-50 border-zinc-300 text-zinc-900'
                        : 'bg-black/40 border-white/15 text-white'
                    }`}
                    style={{ borderColor: undefined }}
                  />
                  <button
                    type="button"
                    onClick={commitName}
                    aria-label="Save name"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                    className="p-1 rounded-lg cursor-pointer shrink-0"
                  >
                    <Check size={12} strokeWidth={3} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    aria-label="Cancel edit"
                    className={`p-1 rounded-lg cursor-pointer shrink-0 ${actionClass}`}
                  >
                    <X size={12} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[15px] font-semibold tracking-[-0.015em] leading-tight truncate">
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={startEdit}
                    title="Edit name"
                    aria-label="Edit display name"
                    className={`p-1 rounded-md cursor-pointer transition-colors shrink-0 ${subtleClass} ${
                      isLight ? 'hover:bg-zinc-100 hover:text-zinc-900' : 'hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Pencil size={11} aria-hidden="true" />
                  </button>
                </div>
              )}
              <div className={`text-[11px] font-normal leading-tight truncate ${subtleClass}`}>
                {isLocal ? 'Local workspace' : email}
              </div>
            </div>
          </div>

          {/* Quick stats (2x2 grid for clean breathing room) */}
          <div className="grid grid-cols-2 gap-2">
            <div className={`px-2.5 py-2.5 rounded-xl border text-center ${tileClass}`}>
              <ShieldCheck size={14} aria-hidden="true" className="mx-auto mb-1" style={{ color: 'var(--accent-text)' }} />
              <div className="text-xs font-semibold tracking-[-0.01em] leading-none truncate">{rankLabel}</div>
              <div className={`text-[10px] font-medium uppercase tracking-[0.06em] tabular-nums leading-none mt-1.5 whitespace-nowrap ${subtleClass}`}>
                {stats.xp || 0} XP
              </div>
            </div>
            <div className={`px-2.5 py-2.5 rounded-xl border text-center ${tileClass}`}>
              <Flame size={14} aria-hidden="true" className="mx-auto mb-1" style={{ color: 'var(--accent-text)' }} />
              <div className="text-xs font-semibold tabular-nums leading-none">{stats.streak || 0}d</div>
              <div className={`text-[10px] font-medium uppercase tracking-[0.06em] leading-none mt-1.5 whitespace-nowrap ${subtleClass}`}>
                Streak
              </div>
            </div>
            <div className={`px-2.5 py-2.5 rounded-xl border text-center ${tileClass}`}>
              <Clock size={14} aria-hidden="true" className="mx-auto mb-1" style={{ color: 'var(--accent-text)' }} />
              <div className="text-xs font-semibold tabular-nums leading-none whitespace-nowrap">{totalFocusLabel}</div>
              <div className={`text-[10px] font-medium uppercase tracking-[0.06em] leading-none mt-1.5 whitespace-nowrap ${subtleClass}`}>
                Total
              </div>
            </div>
            <div
              title="Daily streak with Shorts & Reels blocking enabled"
              className={`px-2.5 py-2.5 rounded-xl border text-center ${tileClass}`}
            >
              <ShieldBan size={14} aria-hidden="true" className="mx-auto mb-1" style={{ color: 'var(--accent-text)' }} />
              <div className="text-xs font-semibold tabular-nums leading-none whitespace-nowrap">
                {stats.shortsFreeStreak || 0}d
              </div>
              <div className={`text-[10px] font-medium uppercase tracking-[0.06em] leading-none mt-1.5 whitespace-nowrap ${subtleClass}`}>
                No Shorts
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className={`pt-2.5 border-t space-y-1 ${isLight ? 'border-zinc-200' : 'border-white/10'}`}>
            <button
              type="button"
              onClick={onToggleTheme}
              className={`w-full px-2.5 py-2 rounded-xl text-[13px] font-medium tracking-[-0.01em] flex items-center justify-between cursor-pointer transition-colors ${actionClass}`}
            >
              <span className="flex items-center gap-2.5">
                {isLight ? <Moon size={15} aria-hidden="true" /> : <Sun size={15} aria-hidden="true" />}
                <span>{isLight ? 'Dark theme' : 'Light theme'}</span>
              </span>
              <span
                className={`text-[10px] font-medium uppercase tracking-[0.06em] px-2 py-0.5 rounded-full border whitespace-nowrap ${
                  isLight
                    ? 'bg-zinc-100 border-zinc-200 text-zinc-600'
                    : 'bg-white/[0.05] border-white/10 text-zinc-400'
                }`}
              >
                {isLight ? 'Light' : 'Dark'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              className={`w-full px-2.5 py-2 rounded-xl text-[13px] font-medium tracking-[-0.01em] flex items-center gap-2.5 cursor-pointer transition-colors ${actionClass}`}
            >
              <Settings size={15} aria-hidden="true" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
              className={`w-full px-2.5 py-2 rounded-xl text-[13px] font-medium tracking-[-0.01em] flex items-center gap-2.5 cursor-pointer transition-colors ${
                isLight ? 'text-red-600 hover:bg-red-50' : 'text-red-400 hover:bg-red-500/10'
              }`}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
