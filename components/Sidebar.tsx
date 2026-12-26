
import React from 'react';
import { Clock, Settings, CheckSquare, CalendarDays, Layout, Youtube, PenLine, Bot, FlaskConical } from 'lucide-react';
import { User, UserStats } from '../types';
import { ProfileMenu } from './ProfileMenu';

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
  const [zoomFactor, setZoomFactor] = React.useState<number>(() => {
    if (typeof window !== 'undefined' && window.electronAPI?.getZoomFactor) {
      return window.electronAPI.getZoomFactor();
    }
    return 1.0;
  });

  React.useEffect(() => {
    const updateZoom = () => {
      if (window.electronAPI?.getZoomFactor) {
        setZoomFactor(window.electronAPI.getZoomFactor());
      }
    };
    updateZoom();
    window.addEventListener('resize', updateZoom);
    window.addEventListener('keydown', updateZoom);
    window.addEventListener('keyup', updateZoom);
    return () => {
      window.removeEventListener('resize', updateZoom);
      window.removeEventListener('keydown', updateZoom);
      window.removeEventListener('keyup', updateZoom);
    };
  }, []);

  const navItems = [
    { id: 'planner', icon: CalendarDays, label: 'Planner Dashboard' },
    { id: 'home', icon: Clock, label: 'Focus' },
    { id: 'zeincy', icon: Bot, label: 'Zeincy AI' }, // Zeincy AI Discipline Master
    { id: 'habits', icon: CheckSquare, label: 'Habits' },
    { id: 'journal', icon: PenLine, label: 'Journal' },
    { id: 'grid', icon: Layout, label: 'Tactical Grid' },
    { id: 'safe-viewer', icon: Youtube, label: 'Safe Viewer' },
    { id: 'popup-lab', icon: FlaskConical, label: 'Pop-up Lab' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <div className={`w-20 h-full flex flex-col items-center py-8 z-50 transition-all duration-300 ${
      isGlassmorphism 
        ? (isBlackText 
            ? 'bg-white/15 backdrop-blur-2xl border-r border-white/30 shadow-[4px_0_24px_rgba(0,0,0,0.04)]' 
            : 'bg-black/35 backdrop-blur-2xl border-r border-white/10 shadow-[4px_0_24px_rgba(0,0,0,0.4)]')
        : (isBlackText
            ? 'bg-white/80 backdrop-blur-md border-r border-black/10'
            : 'bg-black border-r border-[#1a1a1a]')
    }`}>
      <div className="mb-12">
        <span className={`text-xl font-black tracking-tighter italic leading-none transition-colors ${
          isBlackText ? 'text-black' : 'text-white'
        }`}>
          FGX
        </span>
      </div>

      <div className="flex-1 flex flex-col gap-8">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              title={item.label}
              aria-label={item.label}
              className={`p-3 rounded-xl transition-all group relative ${
                isActive 
                  ? (isBlackText
                      ? 'bg-white/35 text-black shadow-sm border border-white/40'
                      : (isGlassmorphism ? 'bg-white/15 text-white shadow-sm' : 'bg-[#111] text-white'))
                  : (isBlackText 
                      ? 'text-zinc-600 hover:text-black hover:bg-white/20' 
                      : 'text-zinc-400 hover:text-white hover:bg-white/5')
              }`}
            >
              <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} />
              {isActive && (
                <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 rounded-r-full ${
                  isBlackText ? 'bg-[#FF5B1F]' : 'bg-[#FF5B1F] shadow-[0_0_10px_rgba(255,91,31,0.75)]'
                }`} />
              )}
            </button>
          );
        })}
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

        {window.electronAPI?.getZoomFactor && (
          <div className={`flex flex-col items-center gap-1 text-[9px] font-black uppercase tracking-widest ${
            isBlackText ? 'text-zinc-600' : 'text-gray-400'
          }`}>
            <span className="opacity-40 select-none">SCALE</span>
            <span className="text-[#FF7A45] border border-[#FF5B1F]/30 bg-[#FF5B1F]/10 px-2 py-0.5 rounded font-mono shadow-[0_0_10px_rgba(255,91,31,0.12)] select-none">
              {Math.round(zoomFactor * 100)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
