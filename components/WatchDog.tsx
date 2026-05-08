import React, { useState, useEffect } from 'react';
import { Shield, ShieldAlert, Eye, Lock, Activity, Wifi, Terminal } from 'lucide-react';
import { BLOCKED_APPS } from '../constants.ts';

interface WatchDogProps {
  isActive: boolean;
  violations: number;
  threat: string | null;
}

export const WatchDog: React.FC<WatchDogProps> = ({ isActive, violations, threat }) => {
  // const [lastThreat, setLastThreat] = useState<string | null>(null); // derived from threat prop now

  useEffect(() => {
    // Optional: Sound effect or logging when threat appears
  }, [threat]);

  return (
    <div className="w-full relative group">
      {isActive && (
        <div className="absolute -left-4 top-2 bottom-2 w-[1px] bg-white/10"></div>
      )}

      {/* Header handled by App.tsx, but redundant scanner animation is cool so we keep a version of it inside content */}

      <div className="bg-[#050505] p-4 border border-white/5">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2 text-sm uppercase tracking-[0.2em] text-gray-400 font-bold">
            <Activity size={12} className={isActive ? "text-neon" : "text-gray-700"} />
            STATUS
          </div>
          <div className={`text-sm font-bold tracking-widest uppercase ${threat ? 'text-red-500 animate-pulse' : isActive ? 'text-white' : 'text-gray-500'}`}>
            {threat ? '! INTERCEPTED !' : isActive ? 'ACTIVE' : 'STANDBY'}
          </div>
        </div>

        <div className="space-y-4">
          {/* Hooks */}
          <div className="flex justify-between items-center border-b border-white/5 pb-2">
            <span className="text-xs text-gray-400 font-bold uppercase tracking-widest">System Hooks</span>
            <span className={`text-xs font-mono font-bold ${isActive ? 'text-neon' : 'text-gray-500'}`}>
              {isActive ? 'CONNECTED' : 'OFFLINE'}
            </span>
          </div>
          <div className="flex justify-between items-center border-b border-white/5 pb-2">
            <span className="text-xs text-gray-400 font-bold uppercase tracking-widest">Threat Response</span>
            <span className={`text-xs font-mono font-bold ${threat ? 'text-red-500' : 'text-gray-500'}`}>
              {threat ? 'ENGAGED' : 'WAITING'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};