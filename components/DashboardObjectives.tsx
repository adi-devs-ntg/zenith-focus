import React, { useState } from 'react';
import { Task, ScheduledItem } from '../types';
import { Plus, Check, Play, X, GripVertical, Maximize2, Zap, Clock } from 'lucide-react';
import { Reorder } from 'framer-motion';
import { getGlassStyles } from '../utils/glass';
import { getFinishedObjectives, getPendingObjectives } from '../utils/objectives';
import { NewObjectiveModal } from './NewObjectiveModal';

export interface PlannedObjectiveItem {
  id: string;
  title: string;
  time?: string;
  meta?: string;
  durationMinutes: number;
}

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
  scheduledItems?: ScheduledItem[];
  onUpdateSchedule?: (items: ScheduledItem[]) => void;
  onStartScheduledItem?: (item: ScheduledItem) => void;
  plannedObjectives?: PlannedObjectiveItem[];
  onStartPlannedObjective?: (item: PlannedObjectiveItem) => void;
  onCompletePlannedObjective?: (id: string) => void;
  onToggleHabitWidget?: () => void;
  isBlackText?: boolean;
  glassLevel?: number;
  sessionContext?: {
    mode: string;
    progressFormatted: string; // e.g. "30 / 45 m"
  };
}

const getPriorityBadgeClass = (priority: Task['priority'], isBlackText?: boolean): string => {
  if (priority === 'high') return 'bg-rose-500/10 border-rose-500/20 text-rose-400';
  if (priority === 'medium') return 'bg-[#FF5B1F]/15 border-[#FF5B1F]/30 text-[#FF8A5B]';
  return !isBlackText
    ? 'bg-transparent border-white/10 text-zinc-400'
    : 'bg-black/[0.05] border-black/10 text-zinc-600';
};

const DashboardObjectivesComponent: React.FC<DashboardObjectivesProps> = ({
  tasks, activeTaskId, onToggleTask, onAddTask, onStartFocus, isActive, onReorderTasks, onDeleteTask, isSessionActive, scheduledItems, onUpdateSchedule, onStartScheduledItem, plannedObjectives = [], onStartPlannedObjective, onCompletePlannedObjective, onToggleHabitWidget, isBlackText, glassLevel = 1, sessionContext
}) => {
  const { cardStyle, activeCardStyle } = getGlassStyles(glassLevel, isBlackText);
  const [isAdding, setIsAdding] = useState(false);

  // Preserve manual drag ordering while keeping active vs finished streams cleanly separated.
  const activeTasks = getPendingObjectives(tasks);
  const finishedTasks = getFinishedObjectives(tasks);
  const totalActiveCount = activeTasks.length + plannedObjectives.length;
  const activeObjective = activeTaskId ? activeTasks.find(t => t.id === activeTaskId) : undefined;
  const isFocusingObjective = Boolean(isSessionActive && activeObjective);

  const renderObjectiveCard = (task: Task, showScheduledTime: boolean) => {
    const mins = task.defaultDuration || 45;
    const isTaskActive = activeTaskId === task.id;
    const pillClass = !isBlackText
      ? 'bg-transparent border-white/10 text-zinc-300'
      : 'bg-black/[0.05] border-black/10 text-zinc-700';

    return (
      <div
        style={isTaskActive ? activeCardStyle : cardStyle}
        className="relative border p-3.5 transition-all duration-150 select-none rounded-2xl group"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="text-zinc-500 hover:text-[#FF8A5B] transition-colors cursor-grab active:cursor-grabbing">
              <GripVertical size={15} />
            </div>

            <div className="flex flex-col min-w-0 flex-1">
              <span
                className={`text-xs font-semibold truncate ${
                  isTaskActive
                    ? 'text-white'
                    : (!isBlackText ? 'text-zinc-200' : 'text-zinc-800')
                }`}
              >
                {task.title}
              </span>
              <div className="flex items-center gap-1.5 mt-1 overflow-hidden flex-wrap">
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full border font-medium uppercase ${getPriorityBadgeClass(task.priority, isBlackText)}`}
                >
                  {task.priority || 'Normal'}
                </span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono ${pillClass}`}>
                  {mins}m
                </span>
                {showScheduledTime && task.scheduledTime && (
                  <span
                    className={`text-[10px] font-mono tracking-wider uppercase whitespace-nowrap flex items-center gap-1 px-2 py-0.5 rounded-full border ${pillClass}`}
                  >
                    <Clock size={10} />
                    <span>{task.scheduledTime}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => onStartFocus(task.id, mins)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 bg-[#FF5B1F] text-white hover:bg-[#FF7138] shadow-[0_0_12px_rgba(255,91,31,0.35)] ${
                isActive && !isTaskActive ? 'opacity-30 cursor-not-allowed' : ''
              }`}
            >
              <Play size={11} fill="currentColor" />
              <span>{isActive && isTaskActive ? 'Return' : 'Focus'}</span>
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); onDeleteTask(task.id); }}
              className="p-1.5 rounded-xl transition-all text-zinc-500 hover:text-rose-400 hover:bg-white/[0.05]"
              title="Delete Objective"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col overflow-hidden h-full font-content">
      {/* HEADER SECTION (NO REPEATED NAME) */}
      <div className={`flex justify-between items-center mb-3 px-1 pb-2.5 border-b ${!isBlackText ? 'border-white/10' : 'border-black/10'}`}>
        <div className="flex items-center gap-2">
          {isFocusingObjective && sessionContext ? (
            <div className="flex flex-col gap-0.5">
              <span className={`text-xs font-semibold ${!isBlackText ? 'text-white' : 'text-slate-900'}`}>
                Focusing: {activeObjective?.title}
              </span>
              <span className={`text-[10px] font-normal ${!isBlackText ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {sessionContext.mode} • {sessionContext.progressFormatted}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${!isBlackText ? 'bg-[#FF5B1F] shadow-[0_0_6px_rgba(255,91,31,0.75)]' : 'bg-orange-600'}`} />
              <span className={`font-heading text-[17px] leading-none uppercase ${!isBlackText ? 'text-zinc-100' : 'text-slate-900'}`}>
                {totalActiveCount} Active {totalActiveCount === 1 ? 'Stream' : 'Streams'}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => onToggleHabitWidget?.()} 
            className={`p-1.5 rounded-xl transition-colors ${!isBlackText ? 'text-zinc-400 hover:text-white hover:bg-white/[0.06]' : 'text-zinc-500 hover:text-black hover:bg-black/[0.06]'}`}
            title="Pop out Habit Widget"
          >
            <Zap size={14} />
          </button>
          <button 
            onClick={() => (window as any).electronAPI?.toggleObjectiveWidget?.()} 
            className={`p-1.5 rounded-xl transition-colors ${!isBlackText ? 'text-zinc-400 hover:text-white hover:bg-white/[0.06]' : 'text-zinc-500 hover:text-black hover:bg-black/[0.06]'}`}
            title="Pop out Objective Widget"
          >
            <Maximize2 size={14} />
          </button>
          {!isFocusingObjective && (
            <button 
              onClick={() => setIsAdding(!isAdding)} 
              className={`p-1.5 px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all ${
                isAdding 
                  ? (!isBlackText ? 'bg-[#FF5B1F]/20 text-[#FF8A5B] border border-[#FF5B1F]/40' : 'bg-orange-500/15 text-orange-700 border border-orange-500/30')
                  : (!isBlackText ? 'bg-transparent hover:bg-[#FF5B1F]/15 text-zinc-300 hover:text-[#FF8A5B] border border-white/10' : 'bg-black/[0.05] hover:bg-orange-500/10 text-zinc-700 hover:text-orange-700 border border-black/10')
              }`}
              title="Add New Objective"
            >
              <Plus size={13} />
              <span>New</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col px-1">
        {/* ACTIVE STREAMS SECTION */}
        <div className="flex-1 flex flex-col min-h-0 mb-1">
          <div className="max-h-[258px] overflow-y-auto no-scrollbar pb-1 transform-gpu">
            {isFocusingObjective && activeObjective ? (
              <div className="space-y-2.5">
                <div key={activeObjective.id} className="relative">
                  {renderObjectiveCard(activeObjective, false)}
                </div>
              </div>
            ) : (
              <Reorder.Group
                axis="y"
                values={activeTasks}
                onReorder={onReorderTasks}
                className="space-y-2.5"
              >
                {activeTasks.map(task => (
                  <Reorder.Item
                    key={task.id}
                    value={task}
                    whileDrag={{ scale: 1.02, zIndex: 50 }}
                    className="relative"
                  >
                    {renderObjectiveCard(task, true)}
                  </Reorder.Item>
                ))}
              </Reorder.Group>
            )}

            {!isFocusingObjective && plannedObjectives.length > 0 && (
              <div className={`space-y-2.5 ${activeTasks.length > 0 ? 'mt-2.5' : ''}`}>
                {plannedObjectives.map(item => {
                  const pillClass = !isBlackText
                    ? 'bg-transparent border-white/10 text-zinc-300'
                    : 'bg-black/[0.05] border-black/10 text-zinc-700';
                  return (
                    <div
                      key={`plan:${item.id}`}
                      style={cardStyle}
                      className="relative border p-3.5 transition-all duration-150 select-none rounded-2xl group"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => onCompletePlannedObjective?.(item.id)}
                            className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              !isBlackText
                                ? 'border-white/25 hover:border-[#FF5B1F] hover:bg-[#FF5B1F]/20 text-transparent hover:text-[#FF8A5B]'
                                : 'border-black/25 hover:border-orange-500 hover:bg-orange-500/15 text-transparent hover:text-orange-600'
                            }`}
                            title="Mark done in Today's Plan"
                            aria-label={`Mark ${item.title} done`}
                          >
                            <Check size={10} strokeWidth={3} />
                          </button>

                          <div className="flex flex-col min-w-0 flex-1">
                            <span
                              className={`text-xs font-semibold truncate ${
                                !isBlackText ? 'text-zinc-200' : 'text-zinc-800'
                              }`}
                            >
                              {item.title}
                            </span>
                            <div className="flex items-center gap-1.5 mt-1 overflow-hidden flex-wrap">
                              <span className="text-[10px] px-2 py-0.5 rounded-full border font-medium bg-[#FF5B1F]/12 border-[#FF5B1F]/30 text-[#FF8A5B]">
                                From Plan
                              </span>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono ${pillClass}`}>
                                {item.durationMinutes || 45}m
                              </span>
                              {item.time && (
                                <span
                                  className={`text-[10px] font-mono tracking-wider uppercase whitespace-nowrap flex items-center gap-1 px-2 py-0.5 rounded-full border ${pillClass}`}
                                >
                                  <Clock size={10} />
                                  <span>{item.time}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onStartPlannedObjective?.(item)}
                            disabled={isActive}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 bg-[#FF5B1F] text-white hover:bg-[#FF7138] shadow-[0_0_12px_rgba(255,91,31,0.35)] ${
                              isActive ? 'opacity-30 cursor-not-allowed' : ''
                            }`}
                          >
                            <Play size={11} fill="currentColor" />
                            <span>Focus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {totalActiveCount === 0 && (
              <div className="h-[80px] border border-dashed border-white/10 flex items-center justify-center mb-8">
                <span className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">No Active Streams</span>
              </div>
            )}

            {/* FINISHED STREAMS SECTION MOVED INSIDE SCROLL AREA */}
            {finishedTasks.length > 0 && (
              <div className="shrink-0 pt-4">
                <div className="flex items-center justify-between mb-4 shrink-0">
                  <span className="text-[10px] font-black tracking-widest text-gray-600 uppercase">
                    {finishedTasks.length} Finished Streams
                  </span>
                  <div className="h-[1px] flex-1 bg-white/5 ml-4"></div>
                </div>
                <div className="space-y-4 opacity-60 hover:opacity-100 transition-opacity duration-300">
                  {finishedTasks.map(task => (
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

      {/* POPUP MODAL FOR NEW OBJECTIVE */}
      <NewObjectiveModal
        isOpen={Boolean(isAdding && !isFocusingObjective)}
        onClose={() => setIsAdding(false)}
        onAddTask={onAddTask}
        scheduledItems={scheduledItems}
        onUpdateSchedule={onUpdateSchedule}
        onStartScheduledItem={onStartScheduledItem}
      />
    </div>
  );
};

export const DashboardObjectives = React.memo(DashboardObjectivesComponent);
