import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Zap, Play, Settings2, Maximize2 } from 'lucide-react';
import { getStats } from '../utils/storage';
import { UserStats, Task } from '../types';

const ObjectiveWidget: React.FC = () => {
  const [stats, setStats] = useState<UserStats | null>(null);
  const [liveSession, setLiveSession] = useState<any>(null);

  useEffect(() => {
    const loadData = async () => {
      const s = await getStats();
      setStats(s);

      const live = localStorage.getItem('zenith_live_session');
      if (live) setLiveSession(JSON.parse(live));
    };

    loadData();
    const interval = setInterval(loadData, 1000);
    return () => clearInterval(interval);
  }, []);

  const activeTask = stats?.tasks.find(t => t.id === liveSession?.activeTaskId);
  const isActive = liveSession?.isActive;
  
  const tasks = stats?.tasks || [];
  const activeTasks = tasks.filter(t => !t.completed);
  const priorityOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
  activeTasks.sort((a, b) => {
    return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
  });
  
  // Format time (MM:SS)
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleFocusNow = () => {
    if ((window as any).electronAPI?.focusApp) {
      (window as any).electronAPI.focusApp();
    }
  };

  if (!stats) return null;

  return (
    <div className="w-full h-full flex flex-col p-4 select-none overflow-hidden">
      {/* Background Glow */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-3xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-white/5 blur-[100px] rounded-full" />
      </div>

      <div className="relative z-10 flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 shrink-0 drag-region pointer-events-auto cursor-move">
          <div className="flex items-center gap-2">
            <div className="p-1 bg-white/10 rounded-lg">
              <Target size={14} className="text-white/70" />
            </div>
            <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-white/50">
              Active Console
            </span>
          </div>
          <div className="flex items-center gap-2 no-drag">
             {isActive && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-white/10 rounded-full border border-white/10">
                   <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse shadow-[0_0_8px_white]" />
                   <span className="text-[9px] text-white font-bold tracking-wider uppercase">Live</span>
                </div>
             )}
          </div>
        </div>

        {/* Task List */}
        <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto scroll-smooth pr-1 pb-2 no-drag custom-scrollbar">
           {activeTasks.length > 0 ? activeTasks.map(task => {
             const isTaskActive = activeTask?.id === task.id && isActive;
             return (
               <div key={task.id} className={`flex items-center gap-3 p-3 rounded-xl border shrink-0 transition-colors ${isTaskActive ? 'bg-white/10 border-white/20' : 'bg-white/5 border-white/5 hover:bg-white/10'}`}>
                  <div className="flex flex-col flex-1 min-w-0 pl-1">
                    <span className="text-base font-bold text-white truncate leading-tight tracking-wide">{task.title}</span>
                    <div className="flex items-center justify-between mt-1.5">
                      <div className="flex items-center gap-1">
                        <Zap size={10} className="text-white/40" />
                        <span className={`text-[10px] uppercase font-bold ${task.priority === 'high' ? 'text-red-400' : task.priority === 'medium' ? 'text-orange-400' : 'text-gray-400'}`}>
                          {task.priority || 'NONE'}
                        </span>
                      </div>
                      {isTaskActive && (
                        <span className="text-[11px] text-neon font-bold tabular-nums tracking-wider uppercase">
                           {formatTime(liveSession.timeLeft)}
                        </span>
                      )}
                    </div>
                  </div>
                  <button 
                    onClick={handleFocusNow}
                    className="no-drag shrink-0 w-10 h-10 flex items-center justify-center bg-white text-black rounded-lg hover:bg-white/90 active:scale-95 transition-all shadow-[0_4px_10px_rgba(0,0,0,0.3)] group"
                  >
                    <Play size={14} fill="currentColor" className="ml-0.5 group-hover:scale-110 transition-transform" />
                  </button>
               </div>
             );
           }) : (
             <div className="flex-1 flex flex-col gap-2 items-center justify-center text-center">
                 <span className="text-[10px] uppercase font-bold text-white/40 tracking-[0.2em]">No Active Objectives</span>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};

export default ObjectiveWidget;
