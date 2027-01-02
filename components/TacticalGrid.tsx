import React, { useState, useMemo } from 'react';
import { Task } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Trash2, X, Play, ArrowRight, ArrowLeft
} from 'lucide-react';

interface TacticalGridProps {
  tasks: Task[];
  onUpdateTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onAddTask: (task: Partial<Task>) => void;
  onStartFocus: (taskId: string, mins: number, subTaskTitle?: string) => void;
  isBlackText?: boolean;
}

const COLUMNS = [
  { 
    id: 'todo', 
    title: 'TO DO', 
    subtitle: 'Backlog & Directives',
    dotColor: 'bg-amber-400',
    badgeClass: (isLight: boolean) =>
      isLight
        ? 'bg-amber-500/12 text-amber-700 border-amber-500/25'
        : 'bg-amber-500/10 text-amber-300 border-amber-500/20',
  },
  { 
    id: 'in-progress', 
    title: 'IN PROGRESS', 
    subtitle: 'Active Execution',
    dotColor: 'bg-sky-400',
    badgeClass: (isLight: boolean) =>
      isLight
        ? 'bg-sky-500/12 text-sky-700 border-sky-500/25'
        : 'bg-sky-500/10 text-sky-300 border-sky-500/20',
  },
  { 
    id: 'done', 
    title: 'DONE', 
    subtitle: 'Completed Milestones',
    dotColor: '',
    isAccent: true,
    badgeClass: () => 'border',
  }
];

export const TacticalGrid: React.FC<TacticalGridProps> = ({ 
  tasks, 
  onUpdateTask, 
  onDeleteTask, 
  onAddTask, 
  onStartFocus,
  isBlackText,
}) => {
  const isLight =
    isBlackText !== undefined
      ? isBlackText
      : typeof window !== 'undefined' &&
        (localStorage.getItem('zenith_text_color_mode') === 'black' ||
          document.body.classList.contains('black-text-mode'));

  // Quick Add State
  const [addingColumnId, setAddingColumnId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  // Group tasks by column status
  const columns = useMemo(() => ({
    'todo': tasks.filter(t => (t.status === 'todo' || !t.status) && (!t.category || t.category === 'mission')),
    'in-progress': tasks.filter(t => t.status === 'in-progress' && (!t.category || t.category === 'mission')),
    'done': tasks.filter(t => t.status === 'done' && (!t.category || t.category === 'mission'))
  }), [tasks]);

  const handleAddTask = (status: 'todo' | 'in-progress' | 'done') => {
    if (!newTaskTitle.trim()) return;
    onAddTask({
      status,
      title: newTaskTitle.trim(),
      priority: newTaskPriority,
      category: 'mission'
    });
    setNewTaskTitle('');
    setAddingColumnId(null);
  };

  const handleDrop = (e: React.DragEvent, status: 'todo' | 'in-progress' | 'done') => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("taskId");
    const task = tasks.find(t => t.id === taskId);
    if (task && task.status !== status) {
      onUpdateTask({ ...task, status, completed: status === 'done' });
    }
  };

  const moveTaskStatus = (task: Task, direction: 'next' | 'prev') => {
    const statusOrder: ('todo' | 'in-progress' | 'done')[] = ['todo', 'in-progress', 'done'];
    const currentIndex = statusOrder.indexOf((task.status as any) || 'todo');
    const newIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (newIndex >= 0 && newIndex < statusOrder.length) {
      const nextStatus = statusOrder[newIndex];
      onUpdateTask({ ...task, status: nextStatus, completed: nextStatus === 'done' });
    }
  };

  const dividerClass = isLight ? 'border-black/[0.08]' : 'border-white/10';
  const headingClass = isLight ? 'text-zinc-900' : 'text-white';
  const mutedClass = isLight ? 'text-zinc-500' : 'text-zinc-400';

  return (
    <div className={`w-full h-full p-2 sm:p-4 overflow-y-auto no-scrollbar scroll-smooth flex flex-col font-sans space-y-6 ${headingClass}`}>
      {/* MAIN KANBAN COLUMNS BOARD */}
      <div className="flex-1 flex gap-6 overflow-x-auto min-h-[540px]">
        {/* COLUMNS MATRIX */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 h-full">
          {COLUMNS.map(col => {
            const colTasks = columns[col.id as keyof typeof columns];
            const isAdding = addingColumnId === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, col.id as any)}
                className={`glass-panel rounded-3xl border p-5 flex flex-col justify-between transition-all ${
                  isLight ? 'hover:border-black/20' : 'hover:border-white/20'
                }`}
              >
                <div className="flex-1 min-h-0 flex flex-col">
                  {/* COLUMN HEADER */}
                  <div className={`flex items-center justify-between pb-4 mb-4 border-b shrink-0 ${dividerClass}`}>
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`}
                        style={col.isAccent ? { backgroundColor: 'var(--accent)', boxShadow: isLight ? 'none' : '0 0 8px var(--accent-glow)' } : undefined}
                      />
                      <div>
                        <h3 className={`text-sm font-bold tracking-wider uppercase font-mono ${headingClass}`}>{col.title}</h3>
                        <p className={`text-xs ${mutedClass}`}>{col.subtitle}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${col.badgeClass(isLight)}`}
                      style={
                        col.isAccent
                          ? {
                              backgroundColor: 'rgb(var(--accent-rgb) / 0.14)',
                              borderColor: 'rgb(var(--accent-rgb) / 0.30)',
                              color: 'var(--accent-text)',
                            }
                          : undefined
                      }
                    >
                      {colTasks.length}
                    </span>
                  </div>

                  {/* TASK CARDS CONTAINER */}
                  <div className="space-y-3 flex-1 max-h-[680px] overflow-y-auto pr-1 no-scrollbar">
                    <AnimatePresence>
                      {colTasks.map(task => {
                        return (
                          <motion.div
                            key={task.id}
                            layout
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                          >
                            <div
                              draggable
                              onDragStart={(e) => e.dataTransfer.setData("taskId", task.id)}
                              className={`p-5 rounded-2xl border transition-all cursor-grab active:cursor-grabbing group relative space-y-3.5 ${
                                isLight
                                  ? 'bg-white/60 hover:bg-white/85 border-black/[0.08] hover:border-black/[0.16]'
                                  : 'bg-white/[0.04] hover:bg-white/[0.07] border-white/10 hover:border-white/20'
                              }`}
                            >
                            {/* PRIORITY BAR & TITLE */}
                            <div className="flex items-start justify-between gap-3">
                              <h4 className={`text-base font-bold leading-snug tracking-wide ${headingClass}`}>
                                {task.title}
                              </h4>
                              
                              {/* PRIORITY BADGE */}
                              <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-bold uppercase shrink-0 tracking-wider border ${
                                task.priority === 'high'
                                  ? isLight
                                    ? 'bg-rose-500/12 text-rose-700 border-rose-500/25'
                                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                  : task.priority === 'medium'
                                  ? isLight
                                    ? 'bg-amber-500/12 text-amber-700 border-amber-500/25'
                                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                  : isLight
                                  ? 'bg-sky-500/12 text-sky-700 border-sky-500/25'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                              }`}>
                                {task.priority || 'med'}
                              </span>
                            </div>

                            {/* TAGS */}
                            {task.tags && task.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {task.tags.map(t => (
                                  <span
                                    key={t}
                                    className={`px-2 py-0.5 border rounded-md text-xs font-mono font-medium ${
                                      isLight
                                        ? 'bg-black/[0.04] text-zinc-700 border-black/[0.08]'
                                        : 'bg-white/[0.05] text-zinc-300 border-white/10'
                                    }`}
                                  >
                                    #{t}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* CARD ACTION BUTTONS */}
                            <div className="flex items-center justify-between pt-1">
                              {/* Left, Right Move & Delete Buttons */}
                              <div className="flex items-center gap-1.5">
                                {col.id !== 'todo' && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); moveTaskStatus(task, 'prev'); }}
                                    className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                                      isLight
                                        ? 'bg-black/[0.05] hover:bg-black/[0.10] text-zinc-700 hover:text-zinc-950'
                                        : 'bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 hover:text-white'
                                    }`}
                                    title="Move left"
                                  >
                                    <ArrowLeft size={14} />
                                  </button>
                                )}
                                {col.id !== 'done' && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); moveTaskStatus(task, 'next'); }}
                                    className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                                      isLight
                                        ? 'bg-black/[0.05] hover:bg-black/[0.10] text-zinc-700 hover:text-zinc-950'
                                        : 'bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 hover:text-white'
                                    }`}
                                    title="Move right"
                                  >
                                    <ArrowRight size={14} />
                                  </button>
                                )}

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteTask(task.id);
                                  }}
                                  className={`p-1.5 rounded-xl transition-all ml-0.5 cursor-pointer ${
                                    isLight
                                      ? 'bg-black/[0.05] hover:bg-rose-500/15 text-zinc-500 hover:text-rose-600'
                                      : 'bg-white/[0.06] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300'
                                  }`}
                                  title="Delete Task"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>

                              {/* Start Focus Session */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStartFocus(task.id, task.defaultDuration || 25);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer border"
                                style={{
                                  backgroundColor: 'rgb(var(--accent-rgb) / 0.14)',
                                  borderColor: 'rgb(var(--accent-rgb) / 0.30)',
                                  color: 'var(--accent-text)',
                                }}
                                title="Launch Focus Session"
                              >
                                <Play size={11} fill="currentColor" />
                                <span>Focus</span>
                              </button>
                            </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </div>

                {/* QUICK ADD TASK FORM */}
                <div className={`mt-4 pt-4 border-t shrink-0 ${dividerClass}`}>
                  {!isAdding ? (
                    <button
                      onClick={() => {
                        setAddingColumnId(col.id);
                        setNewTaskTitle('');
                      }}
                      className={`w-full py-2.5 border border-dashed text-xs font-semibold rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        isLight
                          ? 'bg-black/[0.02] hover:bg-black/[0.05] border-black/15 text-zinc-600 hover:text-zinc-900'
                          : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/15 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <Plus size={14} />
                      <span>Add Task</span>
                    </button>
                  ) : (
                    <div
                      className={`p-3.5 border rounded-2xl space-y-3 ${
                        isLight
                          ? 'bg-white/75 border-black/[0.12]'
                          : 'bg-white/[0.04] border-white/15'
                      }`}
                    >
                      <input
                        autoFocus
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="Task title..."
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddTask(col.id as any);
                          if (e.key === 'Escape') setAddingColumnId(null);
                        }}
                        className={`w-full border text-xs px-3 py-2 rounded-xl outline-none ${
                          isLight
                            ? 'bg-white/85 border-black/12 text-zinc-900 placeholder:text-zinc-400 focus:border-black/30'
                            : 'bg-black/35 border-white/12 text-white placeholder:text-zinc-500 focus:border-white/30'
                        }`}
                      />

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {(['low', 'medium', 'high'] as const).map(p => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setNewTaskPriority(p)}
                              className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase cursor-pointer transition-colors ${
                                newTaskPriority === p
                                  ? 'font-bold'
                                  : isLight
                                  ? 'bg-black/[0.05] text-zinc-600'
                                  : 'bg-white/[0.06] text-zinc-400'
                              }`}
                              style={
                                newTaskPriority === p
                                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }
                                  : undefined
                              }
                            >
                              {p}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setAddingColumnId(null)}
                            className={`p-1 rounded-lg cursor-pointer ${
                              isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            <X size={14} />
                          </button>
                          <button
                            onClick={() => handleAddTask(col.id as any)}
                            className="px-3 py-1 font-bold text-xs rounded-xl font-mono cursor-pointer transition-opacity hover:opacity-90"
                            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-on)' }}
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
