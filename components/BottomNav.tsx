import React from 'react';
import { Home, BarChart2, CheckSquare, Users, Shield } from 'lucide-react';

interface BottomNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  const navItems = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'tasks', icon: CheckSquare, label: 'Tasks' },
    { id: 'shield', icon: Shield, label: 'Shield' },
    { id: 'social', icon: Users, label: 'Team' },
    { id: 'stats', icon: BarChart2, label: 'Stats' },
  ];

  return (
    <div className="w-full mt-auto pt-6 pb-2 z-20">
      <div className="flex items-center justify-around text-gray-500">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button 
              key={item.id} 
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center gap-1.5 transition-colors duration-300 ${isActive ? 'text-white' : 'hover:text-gray-300'}`}
            >
              <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} className={isActive && (item.id === 'shield' || item.id === 'stats' || item.id === 'tasks') ? 'text-neon' : ''} />
              <span className={`text-[10px] font-medium tracking-wide ${isActive && (item.id === 'shield' || item.id === 'stats' || item.id === 'tasks') ? 'text-neon' : ''}`}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};