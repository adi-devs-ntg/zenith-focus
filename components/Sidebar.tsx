
import React from 'react';
import { Clock, Trophy, Settings, CheckSquare, CalendarDays, BookOpen, Layout, Youtube, PenLine } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onTabChange }) => {
  const navItems = [
    { id: 'home', icon: Clock },
    { id: 'habits', icon: CalendarDays },
    { id: 'journal', icon: PenLine },
    { id: 'grid', icon: Layout },
    { id: 'study', icon: BookOpen },
    { id: 'safe-viewer', icon: Youtube }, // New Safe Viewer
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
    </div>
  );
};
