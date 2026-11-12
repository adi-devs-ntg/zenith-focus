import React, { useState } from 'react';
import { Task } from '../types';
import { Target, Plus, Check, Play, SlidersHorizontal, X, GripVertical, Trash2, Minus, Maximize2, Zap, Clock, Bell, Calendar } from 'lucide-react';
import { motion, Reorder } from 'framer-motion';

interface DashboardObjectivesProps {
  tasks: Task[];
  activeTaskId: string | null;
  onSelectTask: (id: string) => void;
  onToggleTask: (id: string) => void;
  onAddTask: (task: Omit<Task, 'id' | 'totalTimeSpent' | 'completed'>) => void;
  onStartFocus: (taskId: string, minutes: number, subTaskTitle?: string) => void;
  isActive: boolean;
  onReorderTasks: (tasks: Task[]) => void;
  onDeleteTask: (id: string) => void;
  onOpenCustomTimer: (taskId: string) => void; 
  isSessionActive?: boolean;
  onToggleHabitWidget?: () => void;
  sessionContext?: {
    mode: string;
    progressFormatted: string; // e.g. "30 / 45 m"
  };
}

const DashboardObjectivesComponent: React.FC<DashboardObjectivesProps> = ({
  tasks, activeTaskId, onSelectTask, onToggleTask, onAddTask, onStartFocus, isActive, onReorderTasks, onDeleteTask, onOpenCustomTimer, isSessionActive, onToggleHabitWidget, sessionContext
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newPriority, setNewPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newIsRepeating, setNewIsRepeating] = useState(false);
  const [newDuration, setNewDuration] = useState(45); // Default duration
  const [showCustomDuration, setShowCustomDuration] = useState(false);
  const [customInputOpen, setCustomInputOpen] = useState<Record<string, boolean>>({});

  // Schedule Setter state
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledTime, setScheduledTime] = useState(() => {
    const d = new Date(Date.now() + 15 * 60 * 1000);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  });
  const [scheduledDate, setScheduledDate] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = (now.getMonth() + 1).toString().padStart(2, '0');
    const d = now.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  // Filter active tasks but DO NOT sort them automatically. Order is now manual.
  const activeTasks = tasks.filter(t => !t.completed && t.title !== 'Primary Directive' && t.category !== 'mission');
  // Filter for session if needed, though usually we want to see all in console
  const displayTasks = isSessionActive ? activeTasks.filter(t => t.id === activeTaskId) : activeTasks;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    let formattedTime = '';
    if (isScheduled && scheduledTime) {
      const [hStr, mStr] = scheduledTime.split(':');
      let h = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      const meridiem = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      formattedTime = `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${meridiem}`;
    }

    onAddTask({
      title: newTaskTitle,
      isRepeating: newIsRepeating,
      priority: newPriority,
      color: '#a3e635',
      defaultDuration: newDuration,
      category: 'objective',
      scheduledTime: isScheduled ? scheduledTime : undefined,
      scheduledDate: isScheduled ? scheduledDate : undefined,
      scheduledAlertEnabled: isScheduled,
      ...(isScheduled ? { scheduledTimeFormatted: formattedTime } : {})
    } as any);

    setNewTaskTitle('');
    setNewPriority('medium');
    setNewIsRepeating(false);
    setNewDuration(45);
    setIsScheduled(false);
    setIsAdding(false);
  };

  const toggleCustomInput = (id: string) => {
    setCustomInputOpen(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="flex flex-col overflow-hidden h-full">
      {/* HEADER */}
      <div className="flex justify-between items-center mb-8 px-2">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 rounded-full border border-[#a3e635] flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-[#a3e635] animate-pulse"></div>
          </div>
          <span className="text-xs font-black tracking-[0.4em] italic text-gray-300 uppercase">
            {isSessionActive && sessionContext ? (
              <div className="flex flex-col gap-1">
                <span className="text-neon">FOCUSING ON: {tasks.find(t => t.id === activeTaskId)?.title}</span>
                <span className="text-[10px] text-gray-500 not-italic tracking-normal">
                  {sessionContext.mode} • PROG: {sessionContext.progressFormatted}
                </span>
              </div>
            ) : "Objective Console"}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => onToggleHabitWidget?.()} 
            className="text-gray-500 hover:text-neon transition-colors"
            title="Pop out Habit Widget"
          >
            <Zap size={16} />
          </button>
          <button 
            onClick={() => (window as any).electronAPI?.toggleObjectiveWidget?.()} 
            className="text-gray-500 hover:text-white transition-colors"
            title="Pop out Objective Widget"
          >
            <Maximize2 size={16} />
          </button>
          {!isSessionActive && (
            <button onClick={() => setIsAdding(!isAdding)} className="text-gray-500 hover:text-white transition-colors">
              <Plus size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col px-1">
        {isAdding && !isSessionActive && (
          <form onSubmit={handleSubmit} className="mb-6 shrink-0 border border-white/20 p-6 bg-black/50 animate-slideDown">
            <input
              type="text"
              placeholder="NEW OBJECTIVE"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              className="w-full bg-transparent text-xl font-black text-white placeholder-gray-800 outline-none mb-6 tracking-[0.1em] uppercase border-b border-white/20 pb-4"
              autoFocus
            />

            <div className="flex flex-col gap-4 mb-6">
              {/* PRIORITY SELECTOR */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mr-2">PRIORITY</span>
                {(['low', 'medium', 'high'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setNewPriority(p)}
                    className={`
                      px-4 py-2 text-[10px] font-black uppercase tracking-widest border transition-all rounded-sm
                      ${newPriority === p
                        ? 'border-[#a3e635] text-[#a3e635] bg-[#a3e635]/10 shadow-[0_0_10px_rgba(163,230,53,0.1)]'
                        : 'border-white/10 text-gray-600 hover:border-white/30 hover:text-white'}
                    `}
                  >
                    {p}
                  </button>
                ))}
              </div>

              {/* DURATION SELECTOR */}
              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mr-2">DURATION</span>

                {!showCustomDuration ? (
                  <div className="flex items-center gap-2">
                    {[30, 45, 60, 90].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setNewDuration(m)}
                        className={`
                          px-4 py-2 text-[10px] font-black uppercase tracking-widest border transition-all rounded-sm
                          ${newDuration === m
                            ? 'border-white text-white bg-white/10'
                            : 'border-white/10 text-gray-600 hover:border-white/30 hover:text-white'}
                        `}
                      >
                        {m}M
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomDuration(true);
                      }}
                      className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest border border-white/10 text-gray-500 hover:text-white hover:border-white/30 transition-all"
                    >
                      CUSTOM
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 animate-in fade-in slide-in-from-left-4 duration-300">
                    <button
                      type="button"
                      onClick={() => setNewDuration(Math.max(5, newDuration - 5))}
                      className="w-8 h-8 flex items-center justify-center border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 hover:border-white/30 transition-all"
                    >
                      <Minus size={14} />
                    </button>

                    <input
                      type="number"
                      value={newDuration}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        if (!isNaN(val) && val > 0) setNewDuration(val);
                      }}
                      className="w-16 h-8 bg-transparent border border-[#a3e635] text-[#a3e635] text-center font-bold text-xs outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => setNewDuration(newDuration + 5)}
                      className="w-8 h-8 flex items-center justify-center border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 hover:border-white/30 transition-all"
                    >
                      <Plus size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCustomDuration(false)}
                      className="ml-2 px-2 py-1 text-[9px] font-bold uppercase text-gray-600 hover:text-red-400"
                    >
                      CLOSE
                    </button>
                  </div>
                )}
              </div>

              {/* FREQUENCY SELECTOR */}
              <div className="flex items-center gap-4">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mr-2">TYPE</span>
                <button
                  type="button"
                  onClick={() => setNewIsRepeating(false)}
                  className={`
                      px-3 py-1 text-[10px] font-bold uppercase tracking-widest border transition-all
                      ${!newIsRepeating
                      ? 'border-white text-white bg-white/10'
                      : 'border-white/10 text-gray-600 hover:border-white/30 hover:text-gray-400'}
                    `}
                >
                  ONCE
                </button>
                <button
                  type="button"
                  onClick={() => setNewIsRepeating(true)}
                  className={`
                      px-3 py-1 text-[10px] font-bold uppercase tracking-widest border transition-all
                      ${newIsRepeating
                      ? 'border-blue-400 text-blue-400 bg-blue-400/10'
                      : 'border-white/10 text-gray-600 hover:border-white/30 hover:text-gray-400'}
                    `}
                >
                  DAILY
                </button>
              </div>

              {/* AI SCHEDULE SETTER & REMINDER */}
              <div className="border border-white/10 rounded-xl p-3 bg-white/[0.02] flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock size={12} className="text-zinc-400" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">SCHEDULE TIME & AI REMINDER</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsScheduled(!isScheduled)}
                    className={`px-2.5 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider border transition-all ${
                      isScheduled 
                        ? 'bg-white text-black font-bold border-white' 
                        : 'bg-transparent text-zinc-500 border-white/10 hover:text-white'
                    }`}
                  >
                    {isScheduled ? 'ARMED' : 'OFF'}
                  </button>
                </div>

                {isScheduled && (
                  <div className={`grid ${newIsRepeating ? 'grid-cols-1' : 'grid-cols-2'} gap-2.5 pt-1 animate-fadeIn`}>
                    <div className="flex flex-col gap-1">
                      <span className="text-[9px] font-mono text-zinc-400 uppercase flex items-center justify-between">
                        <span>Target Time</span>
                        {newIsRepeating && <span className="text-blue-400 text-[8px] font-bold">REPEATS DAILY</span>}
                      </span>
                      <input
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => setScheduledTime(e.target.value)}
                        className="bg-black/50 border border-white/15 focus:border-white/40 text-white rounded-lg px-2.5 py-1.5 text-xs outline-none font-mono"
                        required={isScheduled}
                      />
                    </div>
                    {!newIsRepeating && (
                      <div className="flex flex-col gap-1">
                        <span className="text-[9px] font-mono text-zinc-400 uppercase">Target Date</span>
                        <input
                          type="date"
                          value={scheduledDate}
                          onChange={(e) => setScheduledDate(e.target.value)}
                          className="bg-black/50 border border-white/15 focus:border-white/40 text-white rounded-lg px-2.5 py-1.5 text-xs outline-none font-mono text-zinc-100"
                          required={isScheduled && !newIsRepeating}
                        />
                      </div>
                    )}
                    <div className={`${newIsRepeating ? 'col-span-1' : 'col-span-2'} flex items-center gap-1.5 text-[10px] text-zinc-400 font-mono pt-0.5`}>
                      <Bell size={11} className="text-zinc-400 shrink-0" />
                      <span>
                        {newIsRepeating 
                          ? 'AI will alert you at this exact time every day.' 
                          : 'AI voice & visual alert will strike at exact second.'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-4">
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="text-xs font-bold text-gray-500 uppercase tracking-widest hover:text-white"
              >
                CANCEL
              </button>
              <button type="submit" className="text-xs font-bold tracking-widest text-[#a3e635] uppercase hover:text-white transition-all">
                CONFIRM
              </button>
            </div>
          </form>
        )}

        {/* ACTIVE STREAMS SECTION */}
        <div className="flex-1 flex flex-col min-h-0 mb-2">
          <div className="flex items-center justify-between mb-4 shrink-0">
            <span className="text-xs font-black tracking-widest text-gray-500 uppercase">
              {activeTasks.length} Active Streams
            </span>
            <div className="h-[1px] flex-1 bg-white/10 ml-4"></div>
          </div>
          <div className="max-h-[520px] overflow-y-auto pr-2 no-scrollbar scroll-smooth space-y-6 pb-4 transform-gpu">
            {/* Reorder Group needs to control the list */}
            {isSessionActive ? (
              // When session is active, NO dragging allowed, just show the active one
              <div className="space-y-4">
                {displayTasks.map(task => {
                  const mins = task.defaultDuration || 45;
                  const isTaskActive = activeTaskId === task.id;

                  return (
                    <div key={task.id} className="relative">
                      <div
                        className={`relative border px-6 py-8 transition-colors duration-150 select-none rounded-2xl ${isTaskActive ? 'border-white/40 bg-white/[0.02]' : 'border-white/10 hover:border-white/20'}`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-6 flex-1">
                            <div className="text-gray-600 cursor-not-allowed">
                              <GripVertical size={20} />
                            </div>

                            <div className="flex flex-col min-w-0 flex-1">
                              <span className={`text-xl font-bold uppercase tracking-[0.1em] truncate ${isTaskActive ? 'text-white' : 'text-gray-300'}`}>
                                {task.title}
                              </span>
                              <div className="flex flex-col gap-1.5 mt-2 overflow-hidden items-start">
                                <span className={`text-[11px] font-bold uppercase tracking-[0.15em] whitespace-nowrap ${task.priority === 'high' ? 'text-red-500' :
                                  task.priority === 'medium' ? 'text-[#a3e635]' : 'text-gray-400'
                                  }`}>
                                  {task.priority} PRIORITY
                                </span>
                                <span className="text-[11px] font-bold tracking-[0.15em] text-gray-400 uppercase whitespace-nowrap">
                                  TARGET: {task.defaultDuration || 45}M
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="no-drag">
                               <button
                                 onClick={() => onStartFocus(task.id, mins)}
                                 className={`
                                    h-12 px-7 bg-neon/10 border border-neon text-neon rounded-lg
                                    flex items-center justify-center transition-all font-bold tracking-[0.15em] text-[11px] uppercase
                                    ${isActive && !isTaskActive ? 'opacity-20 cursor-not-allowed' : 'hover:bg-neon hover:text-black hover:scale-[1.01] active:scale-95 shadow-[0_0_15px_rgba(45,212,191,0.2)] hover:shadow-[0_0_20px_rgba(45,212,191,0.6)]'}
                                 `}
                               >
                                  <Play size={14} fill="currentColor" className="mr-2.5" />
                                  {isActive && isTaskActive ? 'RETURN' : 'FOCUS'}
                               </button>
                            </div>
                            <button
                              onClick={(e) => { e.stopPropagation(); onDeleteTask(task.id); }}
                              className="p-2.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                              title="Delete Objective"
                            >
                              <X size={18} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Reorder.Group
                axis="y"
                values={displayTasks}
                onReorder={onReorderTasks}
                className="space-y-4"
              >
                {displayTasks.map(task => {
                  const mins = task.defaultDuration || 45;
                  const isTaskActive = activeTaskId === task.id;

                  return (
                    <Reorder.Item
                      key={task.id}
                      value={task}
                      whileDrag={{ scale: 1.02, zIndex: 50 }}
                      className="relative"
                    >
                      <div
                        className={`relative border px-6 py-8 transition-colors duration-150 select-none bg-black/40 rounded-2xl group ${isTaskActive ? 'border-white/40 bg-white/[0.02]' : 'border-white/10 hover:border-white/20'}`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-6 flex-1">
                            <div className="text-gray-600 hover:text-white transition-colors cursor-grab active:cursor-grabbing">
                              <GripVertical size={20} />
                            </div>

                            <div className="flex flex-col min-w-0 flex-1">
                              <span className={`text-xl font-bold uppercase tracking-[0.1em] truncate ${isTaskActive ? 'text-white' : 'text-gray-300'}`}>
                                {task.title}
                              </span>
                              <div className="flex flex-col gap-1.5 mt-2 overflow-hidden items-start">
                                <span className={`text-[11px] font-bold uppercase tracking-[0.15em] whitespace-nowrap ${task.priority === 'high' ? 'text-red-500' :
                                  task.priority === 'medium' ? 'text-[#a3e635]' : 'text-gray-400'
                                  }`}>
                                  {task.priority} PRIORITY
                                </span>
                                <span className="text-[11px] font-bold tracking-[0.15em] text-gray-400 uppercase whitespace-nowrap">
                                  TARGET: {task.defaultDuration || 45}M
                                </span>
                                {task.scheduledTime && (
                                  <span className="text-[10px] font-mono tracking-wider text-emerald-400 uppercase whitespace-nowrap flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                                    <Clock size={10} />
                                    <span>AI ALERT: {task.scheduledTime}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="no-drag">
                               <button
                                 onClick={() => onStartFocus(task.id, mins)}
                                 className={`
                                    h-12 px-7 bg-neon/10 border border-neon text-neon rounded-lg
                                    flex items-center justify-center transition-all font-bold tracking-[0.15em] text-[11px] uppercase
                                    ${isActive && !isTaskActive ? 'opacity-20 cursor-not-allowed' : 'hover:bg-neon hover:text-black hover:scale-[1.01] active:scale-95 shadow-[0_0_15px_rgba(45,212,191,0.2)] hover:shadow-[0_0_20px_rgba(45,212,191,0.6)]'}
                                 `}
                               >
                                  <Play size={14} fill="currentColor" className="mr-2.5" />
                                  {isActive && isTaskActive ? 'RETURN' : 'FOCUS'}
                               </button>
                            </div>

                            <button
                              onClick={(e) => { e.stopPropagation(); onDeleteTask(task.id); }}
                              className="p-2.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                              title="Delete Objective"
                            >
                              <X size={18} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </Reorder.Item>
                  );
                })}
              </Reorder.Group>
            )}

            {activeTasks.length === 0 && (
              <div className="h-[80px] border border-dashed border-white/10 flex items-center justify-center mb-8">
                <span className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">No Active Streams</span>
              </div>
            )}

            {/* FINISHED STREAMS SECTION MOVED INSIDE SCROLL AREA */}
            {tasks.filter(t => t.completed && t.title !== 'Primary Directive' && t.category !== 'mission').length > 0 && (
              <div className="shrink-0 pt-4">
                <div className="flex items-center justify-between mb-4 shrink-0">
                  <span className="text-[10px] font-black tracking-widest text-gray-600 uppercase">
                    {tasks.filter(t => t.completed && t.title !== 'Primary Directive' && t.category !== 'mission').length} Finished Streams
                  </span>
                  <div className="h-[1px] flex-1 bg-white/5 ml-4"></div>
                </div>
                <div className="space-y-4 opacity-60 hover:opacity-100 transition-opacity duration-300">
                  {tasks.filter(t => t.completed && t.title !== 'Primary Directive' && t.category !== 'mission').map(task => (
                    <div
                      key={task.id}
                      className="relative border border-white/5 bg-white/[0.01] p-6 flex justify-between items-center group rounded-2xl"
                    >
                      <div className="flex items-center gap-6">
                        <button
                          onClick={() => onToggleTask(task.id)}
                          className="w-5 h-5 border border-white/20 bg-white/10 flex items-center justify-center transition-all hover:bg-white/20"
                        >
                          <Check size={12} className="text-white" strokeWidth={4} />
                        </button>

                        <span className="text-[15px] font-bold uppercase tracking-[0.15em] text-gray-500 line-through decoration-white/20">
                          {task.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onToggleTask(task.id)}
                          className="text-xs font-bold text-gray-500 hover:text-white uppercase tracking-widest px-2 py-1 transition-colors"
                        >
                          REVIVE
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); onDeleteTask(task.id); }}
                          className="p-1.5 text-gray-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                          title="Delete Archived Objective"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DashboardObjectives = React.memo(DashboardObjectivesComponent);
