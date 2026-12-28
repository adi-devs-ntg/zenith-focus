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
}

const COLUMNS = [
  { 
    id: 'todo', 
    title: 'TO DO', 
    subtitle: 'Backlog & Directives',
    borderColor: 'border-white/10 hover:border-white/20',
    headerBg: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
    dotColor: 'bg-amber-400'
  },
  { 
    id: 'in-progress', 
    title: 'IN PROGRESS', 
    subtitle: 'Active Execution',
    borderColor: 'border-white/10 hover:border-white/20',
    headerBg: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
    dotColor: 'bg-blue-400'
  },
  { 
    id: 'done', 
    title: 'DONE', 
    subtitle: 'Completed Milestones',
    borderColor: 'border-white/10 hover:border-white/20',
    headerBg: 'bg-[#a3e635]/10 text-[#a3e635] border-[#a3e635]/20',
    dotColor: 'bg-[#a3e635]'
  }
];

export const TacticalGrid: React.FC<TacticalGridProps> = ({ 
  tasks, 
  onUpdateTask, 
  onDeleteTask, 
  onAddTask, 
  onStartFocus 
}) => {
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

  return (
    <div className="w-full h-full text-white p-4 md:p-6 overflow-y-auto no-scrollbar scroll-smooth flex flex-col font-sans space-y-6">
      {/* 🚀 MAIN KANBAN COLUMNS BOARD */}
      <div className="flex-1 flex gap-6 overflow-x-auto min-h-[600px]">
        {/* COLUMNS MATRIX */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6 h-full">
          {COLUMNS.map(col => {
            const colTasks = columns[col.id as keyof typeof columns];
            const isAdding = addingColumnId === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e, col.id as any)}
                className={`bg-white/[0.02] border ${col.borderColor} rounded-3xl p-5 flex flex-col justify-between shadow-sm transition-all`}
              >
                <div>
                  {/* COLUMN HEADER */}
                  <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                    <div className="flex items-center gap-3">
                      <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                      <div>
                        <h3 className="text-sm font-bold tracking-wider text-white uppercase font-mono">{col.title}</h3>
                        <p className="text-xs text-gray-400">{col.subtitle}</p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${col.headerBg}`}>
                      {colTasks.length}
                    </span>
                  </div>

                  {/* TASK CARDS CONTAINER */}
                  <div className="space-y-4 max-h-[680px] overflow-y-auto pr-1 no-scrollbar">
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
                              className="p-6 rounded-2xl border bg-white/[0.03] hover:bg-white/[0.06] border-white/10 hover:border-white/20 transition-all cursor-grab active:cursor-grabbing group relative space-y-4"
                            >
                            {/* PRIORITY BAR & TITLE */}
                            <div className="flex items-center justify-between gap-4 px-1 pt-1">
                              <h4 className="text-base md:text-lg font-bold text-white leading-normal tracking-wide">
                                {task.title}
                              </h4>
                              
                              {/* PRIORITY BADGE */}
                              <span className={`px-3 py-1 rounded-lg text-xs font-mono font-bold uppercase shrink-0 tracking-wider ${
                                task.priority === 'high' ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30' :
                                task.priority === 'medium' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' :
                                'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                              }`}>
                                {task.priority || 'med'}
                              </span>
                            </div>

                            {/* TAGS */}
                            {task.tags && task.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 px-1">
                                {task.tags.map(t => (
                                  <span key={t} className="px-2.5 py-1 bg-white/[0.05] text-gray-200 border border-white/10 rounded-md text-xs font-mono font-medium">
                                    #{t}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* CARD ACTION BUTTONS */}
                            <div className="flex items-center justify-between pt-2">
                              {/* Left, Right Move & Delete Buttons */}
                              <div className="flex items-center gap-1.5">
                                {col.id !== 'todo' && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); moveTaskStatus(task, 'prev'); }}
                                    className="p-1.5 bg-white/5 hover:bg-white/15 rounded-xl text-gray-300 hover:text-white transition-all"
                                    title="Move left"
                                  >
                                    <ArrowLeft size={15} />
                                  </button>
                                )}
                                {col.id !== 'done' && (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); moveTaskStatus(task, 'next'); }}
                                    className="p-1.5 bg-white/5 hover:bg-white/15 rounded-xl text-gray-300 hover:text-white transition-all"
                                    title="Move right"
                                  >
                                    <ArrowRight size={15} />
                                  </button>
                                )}

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteTask(task.id);
                                  }}
                                  className="p-1.5 bg-white/5 hover:bg-rose-500/20 text-gray-400 hover:text-rose-300 rounded-xl transition-all ml-1"
                                  title="Delete Task"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>

                              {/* Start Focus Session */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onStartFocus(task.id, task.defaultDuration || 25);
                                }}
                                className="flex items-center gap-2 px-3.5 py-1.5 bg-white/10 hover:bg-white/20 text-white border border-white/15 rounded-xl text-xs font-mono font-bold transition-all"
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
                <div className="mt-4 pt-4 border-t border-white/10">
                  {!isAdding ? (
                    <button
                      onClick={() => {
                        setAddingColumnId(col.id);
                        setNewTaskTitle('');
                      }}
                      className="w-full py-2.5 bg-white/[0.02] hover:bg-white/[0.05] border border-dashed border-white/20 text-gray-400 hover:text-white text-xs font-semibold rounded-2xl flex items-center justify-center gap-2 transition-all"
                    >
                      <Plus size={14} />
                      <span>Add Task</span>
                    </button>
                  ) : (
                    <div className="bg-black/40 p-3.5 border border-white/20 rounded-2xl space-y-3">
                      <input
                        autoFocus
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="Task title..."
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddTask(col.id as any);
                          if (e.key === 'Escape') setAddingColumnId(null);
                        }}
                        className="w-full bg-black/50 border border-white/10 text-white text-xs px-3 py-2 rounded-xl outline-none focus:border-white/30"
                      />

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {(['low', 'medium', 'high'] as const).map(p => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setNewTaskPriority(p)}
                              className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase ${
                                newTaskPriority === p ? 'bg-white text-black font-bold' : 'bg-white/5 text-gray-400'
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setAddingColumnId(null)}
                            className="p-1 text-gray-400 hover:text-white rounded-lg"
                          >
                            <X size={14} />
                          </button>
                          <button
                            onClick={() => handleAddTask(col.id as any)}
                            className="px-3 py-1 bg-white text-black font-bold text-xs rounded-xl font-mono"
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
