
import React from 'react';
import { Activity, ShieldCheck, Database, Server, History } from 'lucide-react';

export const SystemHealth: React.FC = () => {
  return (
    <div className="flex flex-col gap-6 animate-fadeIn">
      {/* System Status Panel */}
      <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <Activity size={12} className="text-neon" />
          <span className="text-[10px] tracking-[0.4em] text-gray-400 font-bold uppercase italic">Core Health</span>
        </div>
        
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server size={10} className="text-gray-600" />
              <span className="text-[8px] text-gray-500 font-bold uppercase tracking-widest">Neural Processor</span>
            </div>
            <span className="text-[8px] text-neon font-mono">NOMINAL</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database size={10} className="text-gray-600" />
              <span className="text-[8px] text-gray-500 font-bold uppercase tracking-widest">Cognitive Buffer</span>
            </div>
            <span className="text-[8px] text-neon font-mono">STABLE</span>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck size={10} className="text-gray-600" />
              <span className="text-[8px] text-gray-500 font-bold uppercase tracking-widest">Shield Protocol</span>
              <div className="w-1.5 h-1.5 rounded-full bg-neon animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      {/* Mini Session History */}
      <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <History size={12} className="text-gray-500" />
          <span className="text-[10px] tracking-[0.4em] text-gray-400 font-bold uppercase italic">Recent Logs</span>
        </div>
        <div className="space-y-3 opacity-60">
          <div className="flex justify-between items-center border-b border-white/[0.03] pb-2">
            <span className="text-[8px] text-gray-400 font-bold uppercase">Focus_Alpha_7</span>
            <span className="text-[8px] font-mono text-neon">25:00</span>
          </div>
          <div className="flex justify-between items-center border-b border-white/[0.03] pb-2">
            <span className="text-[8px] text-gray-400 font-bold uppercase">Deep_Sync_9</span>
            <span className="text-[8px] font-mono text-neon">45:00</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[8px] text-gray-400 font-bold uppercase">Neural_Rest_2</span>
            <span className="text-[8px] font-mono text-blue-400">05:00</span>
          </div>
        </div>
      </div>
    </div>
  );
};
