
import React from 'react';
import { Clock, Settings, CheckSquare, CalendarDays, Layout, PenLine, Bot } from 'lucide-react';
import { User, UserStats } from '../types';
import { ProfileMenu } from './ProfileMenu';
import { GooeyNav } from './GooeyNav';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  user?: User | null;
  stats?: UserStats;
  onUpdateName?: (name: string) => void;
  onToggleTheme?: () => void;
  onSignOut?: () => void;
  isGlassmorphism?: boolean;
  isBlackText?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  activeTab, 
  onTabChange,
  user = null,
  stats,
  onUpdateName,
  onToggleTheme,
  onSignOut,
  isGlassmorphism = true,
  isBlackText = false
}) => {
  const navItems = [
    { id: 'planner', icon: CalendarDays, label: 'Planner Dashboard' },
    { id: 'home', icon: Clock, label: 'Focus' },
    { id: 'zeincy', icon: Bot, label: 'Zeincy AI' }, // Zeincy AI Discipline Master
    { id: 'habits', icon: CheckSquare, label: 'Habits' },
    { id: 'journal', icon: PenLine, label: 'Journal' },
    { id: 'grid', icon: Layout, label: 'Tactical Grid' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <div
      className={`relative w-[92px] h-full flex flex-col items-center py-5 z-50 transition-all duration-300 ${
        isGlassmorphism
          ? 'bg-transparent'
          : isBlackText
          ? 'bg-white border-r border-black/10'
          : 'bg-[#09090b] border-r border-white/[0.08]'
      }`}
    >
      {/* Delicate transparent vertical hairline divider along the rail's right edge */}
      {isGlassmorphism && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 inset-y-0 w-px"
          style={{
            background: isBlackText
              ? 'linear-gradient(to bottom, transparent 0%, rgba(9, 9, 11, 0.14) 18%, rgba(9, 9, 11, 0.14) 82%, transparent 100%)'
              : 'linear-gradient(to bottom, transparent 0%, rgba(255, 255, 255, 0.16) 18%, rgba(255, 255, 255, 0.16) 82%, transparent 100%)',
          }}
        />
      )}

      {/* Top ZF mark */}
      <div className="mb-4 shrink-0">
        <span
          className={`text-xl font-black tracking-tighter italic leading-none transition-colors select-none ${
            isBlackText ? 'text-black' : 'text-white'
          }`}
        >
          ZF
        </span>
      </div>

      {/* Centered substantial vertical GooeyNav dock */}
      <div className="flex-1 w-full flex flex-col items-center justify-center min-h-0">
        <GooeyNav
          items={navItems.map((item) => ({
            id: item.id,
            label: item.label,
            icon: <item.icon size={22} strokeWidth={activeTab === item.id ? 2.4 : 1.9} />,
          }))}
          activeIndex={Math.max(0, navItems.findIndex((i) => i.id === activeTab))}
          onChange={(_, item) => item.id && onTabChange(item.id)}
          orientation="vertical"
          iconOnly={true}
          frame={true}
          theme={isBlackText ? 'light' : 'dark'}
          particleCount={11}
          spread={24}
          animationTime={540}
          timeVariance={220}
          gooeyness={0.4}
          wobble={0.22}
          hoverEffect={true}
        />
      </div>

      {/* Bottom rhythm divider + animated ProfileMenu */}
      <div className="mt-auto flex flex-col items-center gap-3 shrink-0">
        <span
          aria-hidden="true"
          className="w-8 h-px"
          style={{
            background: isBlackText
              ? 'linear-gradient(to right, transparent, rgba(9, 9, 11, 0.14), transparent)'
              : 'linear-gradient(to right, transparent, rgba(255, 255, 255, 0.18), transparent)',
          }}
        />
        {stats && onSignOut && onUpdateName && onToggleTheme && (
          <ProfileMenu
            user={user}
            stats={stats}
            isLight={isBlackText}
            onUpdateName={onUpdateName}
            onToggleTheme={onToggleTheme}
            onOpenSettings={() => onTabChange('settings')}
            onSignOut={onSignOut}
          />
        )}
      </div>
    </div>
  );
};
