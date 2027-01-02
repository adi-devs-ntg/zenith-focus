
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
    <div className={`w-20 h-full flex flex-col items-center py-6 z-50 transition-all duration-300 ${
      isGlassmorphism
        ? 'bg-transparent'
        : isBlackText
        ? 'bg-white border-r border-black/10'
        : 'bg-[#09090b] border-r border-white/[0.08]'
    }`}>
      <div className="mb-4">
        <span className={`text-xl font-black tracking-tighter italic leading-none transition-colors ${
          isBlackText ? 'text-black' : 'text-white'
        }`}>
          ZF
        </span>
      </div>

      <div className="flex-1 w-full flex flex-col items-center justify-center">
        <GooeyNav
          items={navItems.map((item) => ({
            id: item.id,
            label: item.label,
            icon: <item.icon size={20} strokeWidth={activeTab === item.id ? 2.4 : 2} />,
          }))}
          activeIndex={Math.max(0, navItems.findIndex((i) => i.id === activeTab))}
          onChange={(_, item) => item.id && onTabChange(item.id)}
          orientation="vertical"
          iconOnly={true}
          frame={true}
          theme={isBlackText ? 'light' : 'dark'}
          particleCount={9}
          spread={20}
          animationTime={520}
          timeVariance={220}
          gooeyness={0.35}
          wobble={0.18}
          hoverEffect={true}
          className="gap-[12px]"
        />
      </div>

      <div className="mt-auto flex flex-col items-center gap-3">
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
