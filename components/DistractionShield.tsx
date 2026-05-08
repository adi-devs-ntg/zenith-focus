import React from 'react';
import { Shield, ShieldAlert, Instagram, Twitter, Video, Newspaper, Lock } from 'lucide-react';
import { BLOCKED_APPS } from '../constants';

interface DistractionShieldProps {
  isActive: boolean;
}

export const DistractionShield: React.FC<DistractionShieldProps> = ({ isActive }) => {
  const getIcon = (name: string) => {
    switch (name) {
      case 'Instagram': return <Instagram size={14} />;
      case 'Twitter': return <Twitter size={14} />;
      case 'TikTok': return <Video size={14} />;
      case 'News': return <Newspaper size={14} />;
      default: return <Lock size={14} />;
    }
  };

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className={`relative overflow-hidden rounded-2xl border transition-all duration-500 ${
        isActive 
          ? 'bg-surface-900/50 border-neon/20 shadow-[0_0_30px_-10px_rgba(163,230,53,0.1)]' 
          : 'bg-surface-950 border-surface-800'
      }`}>
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
             <div className={`p-2 rounded-full transition-colors ${isActive ? 'bg-neon/10 text-neon' : 'bg-surface-800 text-gray-500'}`}>
                {isActive ? <Shield size={20} /> : <ShieldAlert size={20} />}
             </div>
             <div>
                <h3 className={`text-sm font-bold ${isActive ? 'text-white' : 'text-gray-400'}`}>
                  Distraction Shield
                </h3>
                <p className="text-xs text-gray-500">
                  {isActive ? '4 Apps Blocked' : 'Protection Inactive'}
                </p>
             </div>
          </div>
          
          <div className="flex -space-x-2">
            {BLOCKED_APPS.map((app) => (
              <div 
                key={app.id} 
                className={`w-7 h-7 rounded-full flex items-center justify-center border-2 border-surface-950 transition-colors ${
                  isActive ? 'bg-surface-800 text-gray-300' : 'bg-surface-900 text-gray-600'
                }`}
                title={app.name}
              >
                {getIcon(app.name)}
              </div>
            ))}
          </div>
        </div>
        
        {/* Active Scan Line Effect */}
        {isActive && (
          <div className="absolute inset-0 w-full h-full pointer-events-none opacity-20 bg-gradient-to-b from-transparent via-neon/10 to-transparent animate-pulse" />
        )}
      </div>
    </div>
  );
};