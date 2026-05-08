
import React, { useState } from 'react';
import { Task } from '../types';
import { motion, Reorder } from 'framer-motion';
import { CheckSquare, Plus, Tag, Trash2, X, Play } from 'lucide-react';

interface TacticalGridProps {
    tasks: Task[];
    onUpdateTask: (task: Task) => void;
    onDeleteTask: (id: string) => void;
    onAddTask: (task: Partial<Task>) => void;
    onStartFocus: (taskId: string, mins: number, subTaskTitle?: string) => void;
}

const COLUMNS = [
    { id: 'todo', title: 'TO DO', color: 'border-white/20' },
    { id: 'in-progress', title: 'IN PROGRESS', color: 'border-blue-500/50' },
    { id: 'done', title: 'DONE', color: 'border-neon/50' }
];

export const TacticalGrid: React.FC<TacticalGridProps> = ({ tasks, onUpdateTask, onDeleteTask, onAddTask, onStartFocus }) => {
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
    const [newSubtask, setNewSubtask] = useState('');
    const [newTag, setNewTag] = useState('');

    // New Task Creation State
    const [isAdding, setIsAdding] = useState(false);
    const [newTaskTitle, setNewTaskTitle] = useState('');

    const handleAddTask = () => {
        if (!newTaskTitle.trim()) return;
        onAddTask({
            status: 'todo',
            title: newTaskTitle,
            priority: 'medium',
            category: 'mission'
        });
        setNewTaskTitle('');
        setIsAdding(false);
    };

    // Group tasks by status
    const columns = {
        'todo': tasks.filter(t => (t.status === 'todo' || !t.status) && (!t.category || t.category === 'mission')),
        'in-progress': tasks.filter(t => t.status === 'in-progress' && (!t.category || t.category === 'mission')),
        'done': tasks.filter(t => t.status === 'done' && (!t.category || t.category === 'mission'))
    };

    const activeTask = tasks.find(t => t.id === selectedTaskId);

    const handleDragEnd = (result: any) => {
        // Framer motion reorder handles state locally for the group, 
        // but for cross-column we need manual handling or a library like dnd-kit.
        // For simplicity in this iteration without adding heavy dependencies,
        // we will use a "Click to Move" or simple native drag approach if Framer is complex across lists.
        // ACTUALLY: Let's implement robust "Click to Move" arrows first as fallback, 
        // and rely on Framer for simple reordering within lists if needed.
        // BUT user asked for Drag and Drop. 
        // Let's use standard HTML5 Drag and Drop for simplicity across columns?
        // Mixed approach: HTML5 native D&D is reliable.
    };

    const onDrop = (e: React.DragEvent, status: 'todo' | 'in-progress' | 'done') => {
        const taskId = e.dataTransfer.getData("taskId");
        const task = tasks.find(t => t.id === taskId);
        if (task && task.status !== status) {
            onUpdateTask({ ...task, status, completed: status === 'done' }); // Sync completed status
        }
    };

    const addSubtask = () => {
        if (!activeTask || !newSubtask.trim()) return;
        const subtask = { id: Math.random().toString(36).substr(2, 9), title: newSubtask, completed: false };
        onUpdateTask({
            ...activeTask,
            subtasks: [...(activeTask.subtasks || []), subtask]
        });
        setNewSubtask('');
    };

    const toggleSubtask = (subId: string) => {
        if (!activeTask) return;
        const newSubtasks = (activeTask.subtasks || []).map(s =>
            s.id === subId ? { ...s, completed: !s.completed } : s
        );
        onUpdateTask({ ...activeTask, subtasks: newSubtasks });
    };

    const addTag = () => {
        if (!activeTask || !newTag.trim()) return;
        if (activeTask.tags?.includes(newTag.trim())) return;
        onUpdateTask({
            ...activeTask,
            tags: [...(activeTask.tags || []), newTag.trim()]
        });
        setNewTag('');
    };

    const removeTag = (tag: string) => {
        if (!activeTask) return;
        onUpdateTask({
            ...activeTask,
            tags: (activeTask.tags || []).filter(t => t !== tag)
        });
    };

    return (
        <div className="flex h-full p-6 gap-6 font-mono overflow-hidden">
            {/* KANBAN BOARD */}
            <div className="flex-1 flex gap-4 h-full overflow-x-auto">
                {COLUMNS.map(col => (
                    <div
                        key={col.id}
                        className="flex-1 min-w-[300px] flex flex-col bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => onDrop(e, col.id as any)}
                    >
                        {/* Column Header */}
                        <div className={`p-4 border-b ${col.color} border-b-[1px] flex justify-between items-center bg-[#0d0d0d]`}>
                            <h3 className="text-xs font-black tracking-[0.2em] text-gray-400 uppercase">{col.title}</h3>
                            <span className="text-[10px] font-bold bg-white/10 px-2 py-0.5 rounded-full text-gray-500">
                                {columns[col.id as keyof typeof columns].length}
                            </span>
                        </div>

                        {/* Tasks Container */}
                        <div className="flex-1 p-3 overflow-y-auto space-y-3">
                            {columns[col.id as keyof typeof columns].map(task => (
                                <motion.div
                                    layoutId={task.id}
                                    key={task.id}
                                    draggable
                                    onDragStart={(e) => e.dataTransfer.setData("taskId", task.id)}
                                    onClick={() => setSelectedTaskId(task.id)}
                                    className={`p-4 bg-[#111] border rounded-sm cursor-grab active:cursor-grabbing hover:bg-[#161616] transition-colors relative group ${selectedTaskId === task.id ? 'border-white/40' : 'border-[#222]'}`}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="text-xs font-bold text-gray-300 uppercase leading-relaxed tracking-wide">
                                            {task.title}
                                        </span>
                                        {task.priority === 'high' && <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.5)]"></div>}
                                    </div>



                                    {/* Preview Stats */}
                                    <div className="flex items-center justify-between mt-3">
                                        <div className="flex items-center gap-3">
                                            {(task.subtasks?.length || 0) > 0 && (
                                                <div className="flex items-center gap-1 text-[9px] text-gray-500">
                                                    <CheckSquare size={10} />
                                                    <span>{task.subtasks?.filter(s => s.completed).length}/{task.subtasks?.length}</span>
                                                </div>
                                            )}
                                            {(task.tags?.length || 0) > 0 && (
                                                <div className="flex gap-1">
                                                    {task.tags?.slice(0, 2).map(tag => (
                                                        <span key={tag} className="text-[8px] px-1.5 py-0.5 bg-white/5 rounded text-gray-500">{tag}</span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        <button
                                            onClick={(e) => { e.stopPropagation(); setSelectedTaskId(task.id); }}
                                            className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-white transition-all"
                                            title="Edit Mission"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                                        </button>
                                    </div>
                                </motion.div>
                            ))}

                            {/* Quick Add Button per column if it's 'todo' */}
                            {col.id === 'todo' && (
                                !isAdding ? (
                                    <button
                                        onClick={() => setIsAdding(true)}
                                        className="w-full py-3 border border-dashed border-[#222] text-gray-600 text-[10px] font-bold uppercase hover:border-white/20 hover:text-white transition-all rounded-sm flex items-center justify-center gap-2"
                                    >
                                        <Plus size={12} /> Add Task
                                    </button>
                                ) : (
                                    <div className="bg-[#111] p-3 border border-[#333] rounded-sm animate-[fadeIn_0.2s_ease-out]">
                                        <input
                                            autoFocus
                                            value={newTaskTitle}
                                            onChange={(e) => setNewTaskTitle(e.target.value)}
                                            placeholder="ENTER MISSION NAME..."
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleAddTask();
                                                if (e.key === 'Escape') setIsAdding(false);
                                            }}
                                            className="w-full bg-black border border-[#333] text-white text-xs px-2 py-2 mb-2 outline-none focus:border-neon uppercase"
                                        />
                                        <div className="flex justify-end gap-2">
                                            <button
                                                onClick={() => setIsAdding(false)}
                                                className="p-1 text-gray-500 hover:text-white"
                                            >
                                                <X size={14} />
                                            </button>
                                            <button
                                                onClick={handleAddTask}
                                                className="p-1 text-neon hover:text-white"
                                            >
                                                <CheckSquare size={14} />
                                            </button>
                                        </div>
                                    </div>
                                )
                            )}
                        </div>
                    </div>
                ))
                }
            </div >

            {/* INSPECTOR PANEL (Right Side) */}
            {
                activeTask && (
                    <motion.div
                        initial={{ x: 100, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        className="w-[350px] bg-[#0d0d0d] border-l border-[#1a1a1a] p-6 flex flex-col h-full shadow-2xl z-20"
                    >
                        <div className="flex justify-between items-start mb-8">
                            <input
                                value={activeTask.title}
                                onChange={(e) => onUpdateTask({ ...activeTask, title: e.target.value })}
                                className="bg-transparent border-b border-neon/50 pb-1 text-sm font-black uppercase tracking-wider text-white w-full outline-none focus:border-neon transition-colors"
                            />
                            <button onClick={() => setSelectedTaskId(null)} className="text-gray-600 hover:text-white"><X size={16} /></button>
                        </div>

                        {/* Subtasks */}
                        <div className="mb-8">
                            <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <CheckSquare size={12} /> Sub-objectives
                            </h3>
                            <div className="space-y-2 mb-3">
                                {activeTask.subtasks?.map(sub => (
                                    <div key={sub.id} className="flex items-center gap-3 group">
                                        <button onClick={() => toggleSubtask(sub.id)} className={`w-3 h-3 border rounded-sm flex items-center justify-center ${sub.completed ? 'bg-neon border-neon' : 'border-gray-600'}`}>
                                            {sub.completed && <div className="w-1.5 h-1.5 bg-black"></div>}
                                        </button>
                                        <span className={`text-base font-black uppercase tracking-tight ${sub.completed ? 'text-gray-600 line-through' : 'text-white'}`}>{sub.title}</span>
                                        {/* Custom Focus Button */}
                                        <button
                                            onClick={() => onStartFocus(activeTask.id, activeTask.defaultDuration || 25, sub.title)}
                                            className="ml-auto bg-white text-black text-[10px] font-black uppercase tracking-[0.2em] px-3 py-1.5 rounded-sm flex items-center gap-2 hover:bg-white/90 transition-all shadow-[0_0_10px_rgba(255,255,255,0.3)]"
                                        >
                                            <Play size={8} fill="currentColor" /> FOCUS
                                        </button>
                                        <button onClick={() => { /* Delete subtask logic? */ }} className="opacity-0 group-hover:opacity-100 text-gray-700 hover:text-red-500 ml-2">
                                            <X size={10} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <input
                                    value={newSubtask}
                                    onChange={(e) => setNewSubtask(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && addSubtask()}
                                    placeholder="Add step..."
                                    className="flex-1 bg-black border border-[#222] text-xs px-2 py-1.5 text-white outline-none focus:border-white/30"
                                />
                                <button onClick={addSubtask} className="bg-white/10 px-2 rounded-sm text-white hover:bg-white/20"><Plus size={14} /></button>
                            </div>
                        </div>

                        {/* Tags */}
                        <div className="mb-8">
                            <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <Tag size={12} /> Metadata
                            </h3>
                            <div className="flex flex-wrap gap-2 mb-3">
                                {activeTask.tags?.map(tag => (
                                    <span key={tag} className="text-[10px] bg-blue-500/10 text-blue-400 px-2 py-1 rounded-sm border border-blue-500/20 flex items-center gap-1 group">
                                        {tag}
                                        <button onClick={() => removeTag(tag)} className="hover:text-white"><X size={8} /></button>
                                    </span>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <input
                                    value={newTag}
                                    onChange={(e) => setNewTag(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && addTag()}
                                    placeholder="Add tag..."
                                    className="flex-1 bg-black border border-[#222] text-xs px-2 py-1.5 text-white outline-none focus:border-white/30"
                                />
                                <button onClick={addTag} className="bg-white/10 px-2 rounded-sm text-white hover:bg-white/20"><Plus size={14} /></button>
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="mt-auto pt-6 border-t border-[#1a1a1a] flex justify-end">
                            <button
                                onClick={() => { onDeleteTask(activeTask.id); setSelectedTaskId(null); }}
                                className="flex items-center gap-2 text-[10px] font-bold text-red-500 uppercase hover:text-red-400 tracking-widest"
                            >
                                <Trash2 size={12} /> Delete Mission
                            </button>
                        </div>
                    </motion.div>
                )
            }
        </div >
    );
};
