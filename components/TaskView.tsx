
import React, { useState } from 'react';
import { Task } from '../types';
import { getFinishedObjectives, getPendingObjectives } from '../utils/objectives';
import { Plus, Check, Trash2, Repeat, Flag, Target, X } from 'lucide-react';

interface TaskViewProps {
  tasks: Task[];
  onAddTask: (task: Omit<Task, 'id' | 'totalTimeSpent' | 'completed'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  activeTaskId: string | null;
  onSelectTask: (id: string) => void;
}

const TaskViewComponent: React.FC<TaskViewProps> = ({ tasks, onAddTask, onToggleTask, onDeleteTask, activeTaskId, onSelectTask }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [isRepeating, setIsRepeating] = useState(false);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddTask({
      title: newTaskTitle,
      isRepeating,
      priority,
      color: '#a3e635', // default neon
      category: 'objective',
      status: 'todo',
      subtasks: [],
      tags: []
    });
    setNewTaskTitle('');
    setIsAdding(false);
  };

  const getPriorityColor = (p: string) => {
    switch (p) {
      case 'high': return 'text-red-500 bg-red-500/10 border-red-500/20';
      case 'medium': return 'text-yellow-500 bg-yellow-500/10 border-yellow-500/20';
      case 'low': return 'text-blue-500 bg-blue-500/10 border-blue-500/20';
      default: return 'text-gray-500';
    }
  };

  const activeTasks = getPendingObjectives(tasks);
  const finishedTasks = getFinishedObjectives(tasks);

  return (
    <div className="w-full h-full overflow-y-auto pb-24 px-4 pt-2 font-mono transform-gpu">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-black text-white uppercase tracking-tighter italic">Objective Console</h2>
          <p className="text-xs text-gray-500 tracking-widest uppercase">{activeTasks.length} ACTIVE_STREAMS // {finishedTasks.length} ARCHIVED</p>
        </div>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className="w-10 h-10 rounded-sm border border-white/20 text-white flex items-center justify-center hover:bg-white hover:text-black transition-all"
        >
          <Plus size={20} />
        </button>
      </div>

      {/* Add Task Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="mb-8 bg-surface-900 border border-surface-800 rounded-sm p-5 animate-[slideDown_0.2s_ease-out]">
          <input
            type="text"
            placeholder="DEFINE NEW OBJECTIVE..."
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            className="w-full bg-transparent text-white text-lg font-black placeholder-gray-800 outline-none mb-6 tracking-tight uppercase border-b border-surface-800 pb-2"
            autoFocus
          />
          <div className="flex items-center justify-between">
            <div className="flex gap-4">
              {/* Updated Recurrence Toggle */}
              <div className="flex bg-surface-800 rounded-sm p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setIsRepeating(false)}
                  className={`px-3 py-1.5 text-[8px] font-black uppercase tracking-widest rounded-sm transition-all ${!isRepeating ? 'bg-white text-black' : 'text-gray-500 hover:text-white'}`}
                >
                  One_Time
                </button>
                <button
                  type="button"
                  onClick={() => setIsRepeating(true)}
                  className={`px-3 py-1.5 text-[8px] font-black uppercase tracking-widest rounded-sm transition-all ${isRepeating ? 'bg-white text-black' : 'text-gray-500 hover:text-white'}`}
                >
                  Daily_Loop
                </button>
              </div>

              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="bg-surface-800 text-gray-400 text-[8px] font-black uppercase tracking-widest rounded-sm px-3 border border-transparent outline-none focus:border-white/20"
              >
                <option value="low">PRIORITY_LOW</option>
                <option value="medium">PRIORITY_MED</option>
                <option value="high">PRIORITY_HIGH</option>
              </select>
            </div>
            <button type="submit" className="text-[10px] font-black tracking-widest text-[#a3e635] border border-[#a3e635]/30 px-6 py-2 rounded-sm hover:bg-[#a3e635] hover:text-black transition-all uppercase">
              Confirm_Protocol
            </button>
          </div>
        </form>
      )}

      {/* Active Tasks Section */}
      <div className="space-y-4 mb-12">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-1 h-3 bg-neon"></div>
          <h3 className="text-xs font-black text-white uppercase tracking-[0.2em]">Active Protocols</h3>
        </div>

        {activeTasks.length > 0 ? activeTasks.map(task => (
          <div
            key={task.id}
            className={`group relative p-5 rounded-sm border transition-colors duration-150 ${activeTaskId === task.id
              ? 'bg-neon/[0.03] border-neon/40 shadow-[0_0_20px_rgba(163,230,53,0.1)]'
              : 'bg-surface-900/40 border-surface-800 hover:border-white/20'
              }`}
          >
            <div className="flex items-start gap-5">
              <div className="flex-1 min-w-0">
                <h3 className="font-black text-sm tracking-tight mb-2 uppercase text-white truncate">
                  {task.title}
                </h3>
                <div className="flex items-center gap-3">
                  <span className={`text-[7px] px-2 py-0.5 rounded-sm border ${getPriorityColor(task.priority)} uppercase font-black tracking-widest`}>
                    {task.priority}_RANK
                  </span>
                  {task.isRepeating && (
                    <span className="flex items-center gap-1.5 text-[7px] text-gray-500 uppercase font-black tracking-widest border border-gray-800 px-2 py-0.5 rounded-sm">
                      <Repeat size={8} /> DAILY_CYCLE
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex flex-col items-end">
                  <span className="text-[8px] font-mono text-gray-500">{(task.totalTimeSpent / 60).toFixed(0)}m_SYNCED</span>
                </div>

                <button
                  onClick={() => onSelectTask(task.id)}
                  title="INITIATE FOCUS"
                  className={`p-2 rounded-sm border transition-all ${activeTaskId === task.id ? 'bg-neon border-neon text-black' : 'border-white/10 text-gray-600 hover:text-white hover:border-white/30'}`}
                >
                  <Target size={14} />
                </button>

                <button
                  onClick={(e) => { e.stopPropagation(); onDeleteTask(task.id); }}
                  title="DELETE OBJECTIVE"
                  className="p-2 rounded-sm border border-white/10 text-gray-500 hover:text-red-400 hover:border-red-500/30 hover:bg-red-500/10 transition-all cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </div>
        )) : (
          <div className="py-12 text-center border border-dashed border-[#1a1a1a] rounded-sm">
            <span className="text-[10px] text-gray-700 font-bold uppercase tracking-[0.3em]">No Active Protocols Initiated</span>
          </div>
        )}
      </div>

      {/* Finished Tasks Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-4 mb-4 opacity-50">
          <div className="w-1 h-3 bg-gray-500"></div>
          <h3 className="text-xs font-black text-gray-500 uppercase tracking-[0.2em]">Archived (7-Day Retention)</h3>
        </div>

        {finishedTasks.map(task => (
          <div
            key={task.id}
            className="group relative p-4 rounded-sm border border-white/5 bg-white/[0.01] flex items-center gap-4 opacity-60 hover:opacity-100 transition-all"
          >
            <button
              onClick={() => onToggleTask(task.id)}
              className="w-4 h-4 rounded-sm border border-neon bg-neon text-black flex items-center justify-center transition-all hover:bg-neon/80"
            >
              <Check size={10} strokeWidth={4} />
            </button>

            <div className="flex-1">
              <span className="font-bold text-xs uppercase tracking-tight text-gray-500 line-through decoration-gray-700">
                {task.title}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[8px] font-mono text-gray-700 uppercase tracking-widest">
                Completed {task.completedAt ? new Date(task.completedAt).toLocaleDateString() : 'Unknown'}
              </span>
              <button
                onClick={() => onDeleteTask(task.id)}
                className="p-1.5 text-gray-600 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                title="PURGE IMMEDIATELY"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        ))}

        {finishedTasks.length === 0 && (
          <div className="py-8 text-center border border-dashed border-[#1a1a1a] rounded-sm opacity-30">
            <span className="text-[9px] text-gray-700 font-bold uppercase tracking-[0.3em]">Archive Cleared</span>
          </div>
        )}
      </div>

    </div>
  );
};

export const TaskView = React.memo(TaskViewComponent);
