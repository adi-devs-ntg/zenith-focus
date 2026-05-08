
import React from 'react';
import { Activity, Zap, Brain, Thermometer } from 'lucide-react';

export const NeuralMetrics: React.FC = () => {
  return (
    <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-5 flex flex-col gap-4 animate-fadeIn">
      <div className="flex items-center gap-2 mb-2">
        <Brain size={12} className="text-neon" />
        <span className="text-[10px] tracking-[0.4em] text-gray-400 font-bold uppercase italic">Neural Metrics</span>
      </div>

      <div className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between items-center text-[7px] font-black uppercase tracking-widest text-gray-600">
            <span>Cognitive Load</span>
            <span className="text-neon">42%</span>
          </div>
          <div className="h-[2px] bg-white/5 w-full overflow-hidden">
            <div className="h-full bg-neon/60 animate-pulse" style={{ width: '42%' }} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between items-center text-[7px] font-black uppercase tracking-widest text-gray-600">
            <span>Synaptic Efficiency</span>
            <span className="text-blue-500">88.4%</span>
          </div>
          <div className="h-[2px] bg-white/5 w-full overflow-hidden">
            <div className="h-full bg-blue-500/60" style={{ width: '88%' }} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-2">
          <div className="bg-black/40 border border-[#1a1a1a] p-2 rounded-sm flex items-center gap-2">
            <Thermometer size={10} className="text-orange-500" />
            <div className="flex flex-col">
              <span className="text-[6px] text-gray-700 font-bold uppercase">Temp</span>
              <span className="text-[9px] font-mono font-bold text-white">36.5°C</span>
            </div>
          </div>
          <div className="bg-black/40 border border-[#1a1a1a] p-2 rounded-sm flex items-center gap-2">
            <Zap size={10} className="text-yellow-500" />
            <div className="flex flex-col">
              <span className="text-[6px] text-gray-700 font-bold uppercase">Output</span>
              <span className="text-[9px] font-mono font-bold text-white">0.9 Gf</span>
            </div>
          </div>
        </div>
      </div>
      
      <div className="mt-2 border-t border-white/[0.03] pt-3">
        <p className="text-[7px] text-gray-600 uppercase tracking-widest leading-relaxed italic">
          Sir, neural oscillations are within nominal parameters. Flow state induction is optimal.
        </p>
      </div>
    </div>
  );
};
