import React, { useState, useMemo } from 'react';
import { 
    Calendar, Clock, Send, Sparkles, CheckCircle2, 
    Trash2, Play, Bell, AlertCircle, Plus, ChevronRight,
    Check, CalendarDays, Filter, ArrowUpRight, Flame, Layers,
    Timer, BookOpen, Briefcase, Dumbbell, Coffee, AlertOctagon,
    SlidersHorizontal, Search
} from 'lucide-react';
import { ScheduledItem } from '../types';
import { parseScheduleBatchWithAI, speakZeincy } from '../utils/cohere';

interface SchedulerProps {
    scheduledItems: ScheduledItem[];
    onUpdateSchedule: (items: ScheduledItem[]) => void;
    onStartFocus?: (durationMinutes: number, taskTitle: string) => void;
}

export const Scheduler: React.FC<SchedulerProps> = ({
    scheduledItems,
    onUpdateSchedule,
    onStartFocus
}) => {
    // Quick Add Inputs
    const [titleInput, setTitleInput] = useState('');
    const [timeInput, setTimeInput] = useState(() => {
        const d = new Date(Date.now() + 30 * 60 * 1000);
        return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    });
    const [dateInput, setDateInput] = useState(() => {
        return new Date().toISOString().split('T')[0];
    });
    const [categoryInput, setCategoryInput] = useState<'focus' | 'work' | 'study' | 'habit' | 'break' | 'urgent'>('focus');
    const [durationInput, setDurationInput] = useState(45);
    const [descriptionInput, setDescriptionInput] = useState('');

    // AI Natural Language input
    const [aiInput, setAiInput] = useState('');
    const [isParsing, setIsParsing] = useState(false);
    const [aiFeedback, setAiFeedback] = useState<string | null>(null);

    // Filters and Search
    const [filterCategory, setFilterCategory] = useState<'all' | 'pending' | 'completed' | 'today'>('pending');
    const [searchQuery, setSearchQuery] = useState('');

    const now = new Date();

    // Handle Quick Manual Creation
    const handleQuickCreate = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const trimmed = titleInput.trim();
        if (!trimmed) return;

        const targetDate = new Date(`${dateInput}T${timeInput || '12:00'}:00`);
        const formattedTime = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const newItem: ScheduledItem = {
            id: `sched-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            title: trimmed,
            targetDateTime: targetDate.toISOString(),
            timeFormatted: formattedTime,
            dateFormatted: dateInput,
            description: descriptionInput.trim() || undefined,
            category: categoryInput,
            durationMinutes: durationInput,
            completed: false,
            alerted: false,
            createdAt: Date.now()
        };

        const updated = [...scheduledItems, newItem].sort((a, b) => 
            new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime()
        );

        onUpdateSchedule(updated);
        setTitleInput('');
        setDescriptionInput('');
        setAiFeedback(`Scheduled "${trimmed}" for ${formattedTime}. Alert armed.`);
    };

    // Handle Natural Language / Text AI Command
    const handleAiProcess = async () => {
        const text = aiInput.trim();
        if (!text || isParsing) return;

        setIsParsing(true);
        setAiFeedback('Parsing intent and computing exact timestamp...');

        try {
            const batch = await parseScheduleBatchWithAI(text);
            const newItems: ScheduledItem[] = batch.items.map((parsed, idx) => ({
                id: `sched-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
                title: parsed.title,
                targetDateTime: parsed.targetDateTime,
                timeFormatted: parsed.timeFormatted,
                dateFormatted: parsed.dateFormatted,
                description: parsed.description,
                category: parsed.category || 'focus',
                durationMinutes: parsed.durationMinutes || 45,
                completed: false,
                alerted: false,
                createdAt: Date.now() + idx
            }));

            const updated = [...scheduledItems, ...newItems].sort((a, b) => 
                new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime()
            );

            onUpdateSchedule(updated);
            setAiInput('');
            setAiFeedback(batch.aiConfirmation);

            // Vocal confirmation
            const isVoiceOn = localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
            if (isVoiceOn) {
                speakZeincy(batch.aiConfirmation);
            }
        } catch (err) {
            console.error('[Scheduler] AI Parse error:', err);
            setAiFeedback('Could not interpret time command. Use direct fields or specify time clearly.');
        } finally {
            setIsParsing(false);
        }
    };

    const handleDelete = (id: string) => {
        const updated = scheduledItems.filter(item => item.id !== id);
        onUpdateSchedule(updated);
    };

    const handleToggleComplete = (id: string) => {
        const updated = scheduledItems.map(item => {
            if (item.id === id) {
                return { ...item, completed: !item.completed };
            }
            return item;
        });
        onUpdateSchedule(updated);
    };

    const handleInstantExecute = (item: ScheduledItem) => {
        if (onStartFocus) {
            onStartFocus(item.durationMinutes || 45, item.title);
        }
    };

    // Filtered & Searched Items
    const filteredItems = useMemo(() => {
        const todayStr = now.toISOString().split('T')[0];
        return scheduledItems.filter(item => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchTitle = item.title.toLowerCase().includes(q);
                const matchDesc = item.description?.toLowerCase().includes(q);
                if (!matchTitle && !matchDesc) return false;
            }

            if (filterCategory === 'pending') return !item.completed;
            if (filterCategory === 'completed') return item.completed;
            if (filterCategory === 'today') return item.dateFormatted === todayStr;
            return true;
        });
    }, [scheduledItems, filterCategory, searchQuery]);

    // Statistics
    const stats = useMemo(() => {
        const todayStr = now.toISOString().split('T')[0];
        const todayCount = scheduledItems.filter(i => i.dateFormatted === todayStr).length;
        const pendingCount = scheduledItems.filter(i => !i.completed).length;
        const completedCount = scheduledItems.filter(i => i.completed).length;
        const upcomingToday = scheduledItems.filter(i => !i.completed && i.dateFormatted === todayStr && new Date(i.targetDateTime).getTime() > now.getTime());
        return { todayCount, pendingCount, completedCount, upcomingToday: upcomingToday.length };
    }, [scheduledItems]);

    // Grouping by Date
    const groupedItems = useMemo(() => {
        const groups: { [date: string]: ScheduledItem[] } = {};
        for (const item of filteredItems) {
            const d = item.dateFormatted || item.targetDateTime.split('T')[0];
            if (!groups[d]) groups[d] = [];
            groups[d].push(item);
        }
        return groups;
    }, [filteredItems]);

    const categories = [
        { id: 'focus', label: 'Deep Focus', icon: Timer, color: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10' },
        { id: 'study', label: 'Study & Read', icon: BookOpen, color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10' },
        { id: 'work', label: 'Execution', icon: Briefcase, color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
        { id: 'habit', label: 'Habit Routine', icon: Dumbbell, color: 'text-purple-400 border-purple-500/30 bg-purple-500/10' },
        { id: 'break', label: 'Rest / Reset', icon: Coffee, color: 'text-amber-400 border-amber-500/30 bg-amber-500/10' },
        { id: 'urgent', label: 'Critical Target', icon: AlertOctagon, color: 'text-rose-400 border-rose-500/30 bg-rose-500/10' },
    ];

    return (
        <div className="flex flex-col h-full w-full max-w-[1720px] mx-auto text-zinc-100 overflow-hidden space-y-4 bg-transparent">
            {/* TOP BAR / STATS METRICS HUD */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 shrink-0">
                <div className="bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 backdrop-blur-xl rounded-2xl p-4 flex items-center justify-between transition-all">
                    <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">Active Pipeline</span>
                        <div className="text-xl font-bold text-white mt-0.5">{stats.pendingCount} <span className="text-xs text-zinc-500 font-normal">Pending</span></div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300">
                        <Clock size={16} />
                    </div>
                </div>

                <div className="bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 backdrop-blur-xl rounded-2xl p-4 flex items-center justify-between transition-all">
                    <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">Today's Radar</span>
                        <div className="text-xl font-bold text-white mt-0.5">{stats.todayCount} <span className="text-xs text-zinc-500 font-normal">Scheduled</span></div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300">
                        <CalendarDays size={16} />
                    </div>
                </div>

                <div className="bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 backdrop-blur-xl rounded-2xl p-4 flex items-center justify-between transition-all">
                    <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">Armed Alerts</span>
                        <div className="text-xl font-bold text-white mt-0.5">{stats.upcomingToday} <span className="text-xs text-emerald-400/80 font-normal">Ready to strike</span></div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300">
                        <Bell size={16} />
                    </div>
                </div>

                <div className="bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 backdrop-blur-xl rounded-2xl p-4 flex items-center justify-between transition-all">
                    <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block font-semibold">Executed Targets</span>
                        <div className="text-xl font-bold text-white mt-0.5">{stats.completedCount} <span className="text-xs text-zinc-500 font-normal">Conquered</span></div>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-zinc-300">
                        <CheckCircle2 size={16} />
                    </div>
                </div>
            </div>

            {/* MAIN 2-COLUMN WORKSPACE (FULL-WIDTH & FULL-HEIGHT) */}
            <div className="flex-1 grid grid-cols-12 gap-5 min-h-0 overflow-hidden">
                {/* LEFT COLUMN: CREATION CONSOLE & AI PARSER (5 Cols) */}
                <div className="col-span-12 lg:col-span-5 flex flex-col gap-4 overflow-y-auto pr-1">
                    {/* 1. Fast Natural Language AI Scheduler */}
                    <div className="bg-white/[0.02] border border-white/10 backdrop-blur-2xl rounded-3xl p-5 shadow-2xl relative overflow-hidden">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-xs uppercase font-mono tracking-wider text-zinc-300 font-semibold flex items-center gap-2">
                                <Sparkles size={14} className="text-zinc-400" />
                                Smart AI Prompt Scheduler
                            </span>
                            <span className="text-[10px] text-zinc-400 font-mono">Cohere Engine</span>
                        </div>

                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={aiInput}
                                onChange={(e) => setAiInput(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') handleAiProcess(); }}
                                placeholder="e.g., 'Study React at 4:30 PM' or 'Code in 25 mins'..."
                                className="flex-1 bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all placeholder:text-zinc-600 backdrop-blur-md"
                                disabled={isParsing}
                            />
                            <button
                                type="button"
                                onClick={handleAiProcess}
                                disabled={!aiInput.trim() || isParsing}
                                className={`px-4 py-2.5 rounded-xl font-semibold text-xs tracking-wider uppercase transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                                    !aiInput.trim() || isParsing
                                        ? 'bg-white/[0.03] text-zinc-600 border border-white/5 cursor-not-allowed'
                                        : 'bg-white hover:bg-zinc-200 text-black shadow-md active:scale-95'
                                }`}
                            >
                                {isParsing ? (
                                    <>
                                        <div className="w-3 h-3 border-2 border-black border-t-transparent rounded-full animate-spin" />
                                        <span>Parsing</span>
                                    </>
                                ) : (
                                    <>
                                        <Send size={12} />
                                        <span>Parse</span>
                                    </>
                                )}
                            </button>
                        </div>

                        {aiFeedback && (
                            <div className="mt-3 p-2.5 bg-black/30 border border-white/10 rounded-xl text-xs text-zinc-300 flex items-start gap-2 backdrop-blur-md">
                                <Check size={14} className="mt-0.5 text-zinc-400 shrink-0" />
                                <span className="leading-relaxed">{aiFeedback}</span>
                            </div>
                        )}
                    </div>

                    {/* 2. Structured Precision Schedule Builder */}
                    <form onSubmit={handleQuickCreate} className="bg-white/[0.02] border border-white/10 backdrop-blur-2xl rounded-3xl p-5 shadow-2xl flex flex-col gap-4">
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                            <span className="text-xs uppercase font-mono tracking-wider text-zinc-300 font-semibold flex items-center gap-2">
                                <Plus size={14} className="text-zinc-400" />
                                Direct Target Configuration
                            </span>
                            <span className="text-[10px] text-zinc-400 font-mono">Exact-Time Alert</span>
                        </div>

                        {/* Title Field */}
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-mono uppercase text-zinc-400 font-medium">Objective Title</label>
                            <input
                                type="text"
                                required
                                value={titleInput}
                                onChange={(e) => setTitleInput(e.target.value)}
                                placeholder="What needs to be executed?"
                                className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all placeholder:text-zinc-600 backdrop-blur-md"
                            />
                        </div>

                        {/* Date and Time Row */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-mono uppercase text-zinc-400 font-medium">Target Date</label>
                                <input
                                    type="date"
                                    required
                                    value={dateInput}
                                    onChange={(e) => setDateInput(e.target.value)}
                                    className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-xl px-3.5 py-2 text-xs outline-none transition-all font-mono backdrop-blur-md"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[11px] font-mono uppercase text-zinc-400 font-medium">Exact Time</label>
                                <input
                                    type="time"
                                    required
                                    value={timeInput}
                                    onChange={(e) => setTimeInput(e.target.value)}
                                    className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-xl px-3.5 py-2 text-xs outline-none transition-all font-mono backdrop-blur-md"
                                />
                            </div>
                        </div>

                        {/* Category Selector Chips */}
                        <div className="space-y-2">
                            <label className="text-[11px] font-mono uppercase text-zinc-400 font-medium">Operational Class</label>
                            <div className="grid grid-cols-3 gap-2">
                                {categories.map(cat => {
                                    const Icon = cat.icon;
                                    const isSelected = categoryInput === cat.id;
                                    return (
                                        <button
                                            type="button"
                                            key={cat.id}
                                            onClick={() => setCategoryInput(cat.id as any)}
                                            className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer backdrop-blur-sm ${
                                                isSelected
                                                    ? 'bg-white/15 border-white/40 text-white shadow-sm'
                                                    : 'bg-black/30 border-white/10 text-zinc-400 hover:text-zinc-200 hover:border-white/20'
                                            }`}
                                        >
                                            <Icon size={13} className="shrink-0" />
                                            <span className="text-[11px] font-medium truncate">{cat.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Duration presets */}
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-mono uppercase text-zinc-400 font-medium">Session Block Length</label>
                            <div className="flex gap-2">
                                {[15, 25, 45, 60, 90].map(mins => (
                                    <button
                                        key={mins}
                                        type="button"
                                        onClick={() => setDurationInput(mins)}
                                        className={`flex-1 py-1.5 rounded-lg border text-xs font-mono transition-all cursor-pointer backdrop-blur-sm ${
                                            durationInput === mins
                                                ? 'bg-white text-black font-semibold border-white'
                                                : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white hover:border-white/20'
                                        }`}
                                    >
                                        {mins}m
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Description Notes */}
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-mono uppercase text-zinc-400 font-medium">Execution Directives (Optional)</label>
                            <textarea
                                rows={2}
                                value={descriptionInput}
                                onChange={(e) => setDescriptionInput(e.target.value)}
                                placeholder="Key instructions or links to consult..."
                                className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-xl px-3.5 py-2 text-xs outline-none transition-all placeholder:text-zinc-600 resize-none backdrop-blur-md"
                            />
                        </div>

                        {/* Submit Target Button */}
                        <button
                            type="submit"
                            className="w-full py-3 bg-white hover:bg-zinc-200 text-black font-bold text-xs tracking-wider uppercase rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md mt-1 active:scale-95"
                        >
                            <Plus size={15} />
                            <span>Arm Scheduled Alert</span>
                        </button>
                    </form>
                </div>

                {/* RIGHT COLUMN: INTERACTIVE TIMELINE & CALENDAR AGENDA (7 Cols) */}
                <div className="col-span-12 lg:col-span-7 flex flex-col bg-white/[0.02] border border-white/10 backdrop-blur-2xl rounded-3xl p-5 shadow-2xl min-h-0 overflow-hidden">
                    {/* Header Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4 shrink-0">
                        <div className="flex items-center gap-2">
                            <Calendar size={18} className="text-zinc-400" />
                            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                                Operational Timeline
                            </h2>
                            <span className="text-[10px] font-mono bg-white/[0.04] border border-white/10 text-zinc-400 px-2 py-0.5 rounded">
                                {filteredItems.length} Records
                            </span>
                        </div>

                        {/* Filter tabs & Search */}
                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                            <div className="relative">
                                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Filter tasks..."
                                    className="bg-black/40 border border-white/10 focus:border-white/30 text-white text-xs pl-8 pr-3 py-1.5 rounded-lg outline-none w-36 transition-all backdrop-blur-md"
                                />
                            </div>

                            <div className="flex bg-white/[0.03] border border-white/10 rounded-lg p-0.5 backdrop-blur-sm">
                                <button
                                    onClick={() => setFilterCategory('pending')}
                                    className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all cursor-pointer ${
                                        filterCategory === 'pending' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                                    }`}
                                >
                                    Pending
                                </button>
                                <button
                                    onClick={() => setFilterCategory('today')}
                                    className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all cursor-pointer ${
                                        filterCategory === 'today' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                                    }`}
                                >
                                    Today
                                </button>
                                <button
                                    onClick={() => setFilterCategory('completed')}
                                    className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all cursor-pointer ${
                                        filterCategory === 'completed' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                                    }`}
                                >
                                    Done
                                </button>
                                <button
                                    onClick={() => setFilterCategory('all')}
                                    className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all cursor-pointer ${
                                        filterCategory === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                                    }`}
                                >
                                    All
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Scrollable Timeline List */}
                    <div className="flex-1 overflow-y-auto space-y-5 pt-4 pr-1">
                        {Object.keys(groupedItems).length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-zinc-500 space-y-3">
                                <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-center text-zinc-500">
                                    <Clock size={22} />
                                </div>
                                <h3 className="text-sm font-semibold text-zinc-400">Timeline Is Clear</h3>
                                <p className="text-xs text-zinc-500 max-w-sm">
                                    Use the left console to schedule your upcoming targets. The application will trigger an exact-time alert and bring Zenith Focus to the front.
                                </p>
                            </div>
                        ) : (
                            Object.entries(groupedItems).map(([dateStr, items]) => {
                                const isDateToday = dateStr === now.toISOString().split('T')[0];
                                return (
                                    <div key={dateStr} className="space-y-2.5">
                                        {/* Date Group Heading */}
                                        <div className="flex items-center gap-2 px-1">
                                            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
                                                {isDateToday ? '• Today' : dateStr}
                                            </span>
                                            <div className="flex-1 h-px bg-white/10" />
                                            <span className="text-[10px] font-mono text-zinc-500">{items.length} items</span>
                                        </div>

                                        {/* Items for this date */}
                                        <div className="space-y-2">
                                            {items.map(item => {
                                                const itemTime = new Date(item.targetDateTime);
                                                const isPast = itemTime.getTime() < now.getTime();
                                                const categoryObj = categories.find(c => c.id === item.category) || categories[0];
                                                const CatIcon = categoryObj.icon;

                                                return (
                                                    <div
                                                        key={item.id}
                                                        className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 group backdrop-blur-md ${
                                                            item.completed
                                                                ? 'bg-white/[0.01] border-white/5 opacity-60'
                                                                : isPast
                                                                ? 'bg-black/30 border-white/10'
                                                                : 'bg-white/[0.03] hover:bg-white/[0.05] border-white/10 hover:border-white/20 shadow-sm'
                                                        }`}
                                                    >
                                                        {/* Left section: Checkbox & Info */}
                                                        <div className="flex items-start gap-3 min-w-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleComplete(item.id)}
                                                                className={`mt-0.5 p-1 rounded-md transition-colors cursor-pointer ${
                                                                    item.completed
                                                                        ? 'text-zinc-200 bg-white/10'
                                                                        : 'text-zinc-600 hover:text-white border border-white/10'
                                                                }`}
                                                                title={item.completed ? "Mark pending" : "Mark completed"}
                                                            >
                                                                <CheckCircle2 size={16} />
                                                            </button>

                                                            <div className="min-w-0">
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className={`text-xs font-semibold truncate ${item.completed ? 'line-through text-zinc-500' : 'text-white'}`}>
                                                                        {item.title}
                                                                    </span>
                                                                    <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border flex items-center gap-1 ${categoryObj.color}`}>
                                                                        <CatIcon size={10} />
                                                                        {categoryObj.label}
                                                                    </span>
                                                                    {item.alerted && !item.completed && (
                                                                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.04] text-zinc-400 border border-white/10 flex items-center gap-1">
                                                                            <Bell size={10} /> Alert Fired
                                                                        </span>
                                                                    )}
                                                                </div>

                                                                {item.description && (
                                                                    <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
                                                                        {item.description}
                                                                    </p>
                                                                )}

                                                                <div className="flex items-center gap-3 mt-1.5 text-[11px] font-mono text-zinc-400">
                                                                    <div className="flex items-center gap-1 text-zinc-200 font-semibold">
                                                                        <Clock size={11} className="text-zinc-400" />
                                                                        <span>{item.timeFormatted}</span>
                                                                    </div>
                                                                    <span>• {item.durationMinutes || 45}m block</span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Right Action buttons */}
                                                        <div className="flex items-center gap-2 shrink-0">
                                                            {!item.completed && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleInstantExecute(item)}
                                                                    className="px-3 py-1.5 bg-white/[0.06] hover:bg-white text-zinc-200 hover:text-black border border-white/10 hover:border-white rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                                                                    title="Start session now"
                                                                >
                                                                    <Play size={12} className="fill-current" />
                                                                    <span>Start</span>
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDelete(item.id)}
                                                                className="p-1.5 text-zinc-500 hover:text-rose-400 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                                                                title="Delete item"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
