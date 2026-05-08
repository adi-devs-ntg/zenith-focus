
import React from 'react';
import { Task } from '../types';
import { Target, Clock, Zap, AlertCircle } from 'lucide-react';

interface ActiveTaskPanelProps {
  task: Task | null;
  isActive: boolean;
}

export const ActiveTaskPanel: React.FC<ActiveTaskPanelProps> = ({ task, isActive }) => {
  if (!task) {
    return (
      <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-5 rounded-sm flex flex-col items-center justify-center text-center group">
        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center mb-3 group-hover:bg-white/10 transition-colors">
          <Target size={16} className="text-gray-600" />
        </div>
        <span className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.2em]">No Target Objective</span>
        <p className="text-[8px] text-gray-700 mt-1 uppercase">Select a task from the console to focus neural activity.</p>
      </div>
    );
  }

  const priorityColor = task.priority === 'high' ? 'text-red-500' : task.priority === 'medium' ? 'text-yellow-500' : 'text-blue-500';

  return (
    <div className={`bg-[#0a0a0a] border p-5 rounded-sm transition-all duration-500 ${isActive ? 'border-neon/40 bg-neon/[0.02]' : 'border-[#1a1a1a]'}`}>
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center gap-2">
          <Target size={14} className={isActive ? "text-neon animate-pulse" : "text-gray-500"} />
          <span className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.2em]">Active Objective</span>
        </div>
        <div className={`px-2 py-0.5 border text-[7px] font-black uppercase tracking-widest ${priorityColor} border-current opacity-70`}>
          {task.priority}_PRIORITY
        </div>
      </div>

      <h3 className="text-sm font-black text-white tracking-tight uppercase mb-4 truncate">
        {task.title}
      </h3>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-black/40 border border-[#1a1a1a] p-3 rounded-sm flex flex-col">
          <span className="text-[6px] text-gray-600 font-black uppercase tracking-[0.2em] mb-1">Time Invested</span>
          <div className="flex items-center gap-1.5">
            <Clock size={10} className="text-gray-500" />
            <span className="text-[10px] text-white font-mono font-bold">{(task.totalTimeSpent / 60).toFixed(1)}m</span>
          </div>
        </div>
        <div className="bg-black/40 border border-[#1a1a1a] p-3 rounded-sm flex flex-col">
          <span className="text-[6px] text-gray-600 font-black uppercase tracking-[0.2em] mb-1">Protocol</span>
          <div className="flex items-center gap-1.5">
            <Zap size={10} className={isActive ? "text-neon" : "text-gray-700"} />
            <span className={`text-[10px] font-mono font-bold ${isActive ? 'text-neon' : 'text-gray-700'}`}>
              {isActive ? 'ENGAGED' : 'STANDBY'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
