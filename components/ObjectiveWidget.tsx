import React, { useState, useEffect } from 'react';
import { Target, Zap, Play, X, CheckSquare } from 'lucide-react';
import { getStats } from '../utils/storage';
import { getPendingObjectives } from '../utils/objectives';
import { UserStats } from '../types';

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
    const interval = setInterval(loadData, 2000);
    return () => clearInterval(interval);
  }, []);

  const activeTask = stats?.tasks.find(t => t.id === liveSession?.activeTaskId);
  const isActive = liveSession?.isActive;
  
  const tasks = stats?.tasks || [];
  const activeTasks = getPendingObjectives(tasks);
  const priorityOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
  activeTasks.sort((a, b) => {
    return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
  });
  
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
    <div className="w-full h-full p-2 select-none font-sans flex flex-col box-border overflow-hidden bg-transparent">
      {/* Sleek Tactical Obsidian Container */}
      <div className="w-full h-full bg-[#070709]/95 backdrop-blur-2xl border border-white/[0.12] rounded-2xl flex flex-col overflow-hidden relative shadow-2xl ring-1 ring-white/5 p-3.5">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-white/[0.08] drag-region shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#ccff00] shadow-[0_0_8px_#ccff00]" />
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-white">
              Objectives
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 font-semibold ml-0.5">
              {activeTasks.length} Pending
            </span>
          </div>

          <div className="flex items-center gap-1.5 no-drag">
            {isActive && (
              <div className="flex items-center gap-1.5 px-2 py-0.5 bg-[#ccff00]/10 border border-[#ccff00]/20 rounded-full font-mono">
                <div className="w-1.5 h-1.5 bg-[#ccff00] rounded-full animate-pulse shadow-[0_0_6px_#ccff00]" />
                <span className="text-[9.5px] text-[#ccff00] font-bold uppercase">Active</span>
              </div>
            )}
            <button
              onClick={() => (window as any).electronAPI?.toggleObjectiveWidget?.()}
              className="p-1 text-zinc-500 hover:text-white hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              title="Close Objectives Widget"
            >
              <X size={12} />
            </button>
          </div>
        </div>

        {/* Task List */}
        <div className="flex-1 overflow-y-auto space-y-2 no-drag custom-scrollbar pr-0.5">
          {activeTasks.length > 0 ? (
            activeTasks.map(task => {
              const isTaskActive = activeTask?.id === task.id && isActive;
              return (
                <div 
                  key={task.id} 
                  className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-150 ${
                    isTaskActive 
                      ? 'bg-white/[0.07] border-white/[0.2] shadow-sm' 
                      : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.05] hover:border-white/[0.12]'
                  }`}
                >
                  <div className="flex flex-col flex-1 min-w-0 pr-2">
                    <span className="text-xs font-semibold text-zinc-100 truncate">{task.title}</span>
                    <div className="flex items-center gap-2 mt-1 font-mono text-[10px]">
                      <span className={`uppercase font-bold px-1.5 py-0.2 rounded text-[9px] ${
                        task.priority === 'high' 
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/20' 
                          : task.priority === 'medium' 
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/20' 
                            : 'bg-blue-500/15 text-blue-300 border border-blue-500/20'
                      }`}>
                        {task.priority || 'MED'}
                      </span>
                      {isTaskActive && (
                        <span className="text-[#ccff00] font-bold tracking-tight">
                          {formatTime(liveSession.timeLeft)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button 
                    onClick={handleFocusNow}
                    className="no-drag w-7 h-7 flex items-center justify-center bg-white hover:bg-zinc-200 text-black rounded-lg transition-all shadow-sm shrink-0 cursor-pointer"
                    title="Focus Now"
                  >
                    <Play size={10} fill="currentColor" className="ml-0.5" />
                  </button>
                </div>
              );
            })
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-zinc-500">
              <CheckSquare size={16} className="text-zinc-600 mb-1" />
              <span className="text-xs font-mono font-bold uppercase tracking-wider">No Pending Tasks</span>
            </div>
          )}
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(255, 255, 255, 0.12); border-radius: 10px; }
      `}} />
    </div>
  );
};

export default ObjectiveWidget;
