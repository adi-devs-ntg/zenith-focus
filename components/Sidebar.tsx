
import React from 'react';
import { Clock, Trophy, Settings, CheckSquare, CalendarDays, BookOpen, Layout, Youtube, PenLine, Bot } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onTabChange }) => {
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
    { id: 'home', icon: Clock },
    { id: 'zeincy', icon: Bot }, // Zeincy AI Discipline Master
    { id: 'scheduler', icon: CalendarDays }, // Precision AI Scheduler
    { id: 'habits', icon: CheckSquare },
    { id: 'journal', icon: PenLine },
    { id: 'grid', icon: Layout },
    { id: 'safe-viewer', icon: Youtube },
    { id: 'settings', icon: Settings },
  ];

  return (
    <div className="w-20 h-full bg-black border-r border-[#1a1a1a] flex flex-col items-center py-8 z-50">
      <div className="mb-12">
        <span className="text-xl font-black tracking-tighter italic text-white leading-none">FGX</span>
      </div>

      <div className="flex-1 flex flex-col gap-8">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`p-3 rounded-md transition-all group relative ${isActive ? 'bg-[#111] text-white' : 'text-gray-600 hover:text-white'
                }`}
            >
              <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} />
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-white rounded-r-full" />
              )}
            </button>
          );
        })}
      </div>

      {window.electronAPI?.getZoomFactor && (
        <div className="mt-auto flex flex-col items-center gap-1 text-[9px] font-black text-gray-500 uppercase tracking-widest">
          <span className="opacity-40 select-none">SCALE</span>
          <span className="text-neon border border-neon/20 bg-neon/5 px-2 py-0.5 rounded font-mono shadow-[0_0_10px_rgba(163,230,53,0.05)] select-none">
            {Math.round(zoomFactor * 100)}%
          </span>
        </div>
      )}
    </div>
  );
};
