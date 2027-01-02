import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  PencilLine,
  Smile,
  Meh,
  Frown,
  Zap,
  Heart,
  Save,
  X,
  Sparkles,
  BookOpen,
  Trash2,
  Search,
  Sun,
  CheckCircle2,
  Feather,
  Flame,
  Edit3,
  TrendingUp,
  Lightbulb,
  AlertTriangle,
  Target,
  Brain,
  ListTodo,
  Check,
} from 'lucide-react';
import { JournalEntry } from '../types';
import { SectionHeader } from './SectionHeader';

const PLANNER_STORAGE_KEY = 'zenith_not_another_planner_v2';

interface JournalTodoItem {
  id: string;
  text: string;
  done: boolean;
}

const loadPlannerTodos = (): JournalTodoItem[] => {
  try {
    const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.theList) ? parsed.theList : [];
  } catch {
    return [];
  }
};

const savePlannerTodos = (items: JournalTodoItem[]) => {
  try {
    const raw = localStorage.getItem(PLANNER_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    localStorage.setItem(PLANNER_STORAGE_KEY, JSON.stringify({ ...parsed, theList: items }));
  } catch {
    // ignore storage errors
  }
};

interface JournalViewProps {
  entries?: JournalEntry[];
  onSave: (entry: Omit<JournalEntry, 'id' | 'timestamp'> & { id?: string }) => void;
  onDelete?: (id: string) => void;
  onCancel: () => void;
  isBlackText?: boolean;
}

interface MoodConfig {
  id: string;
  label: string;
  icon: React.ElementType;
  quote: string;
}

const CARD_DARK_CLASS =
  'glass-panel rounded-[22px] border hover:border-[#FF5B1F]/28 transition-colors duration-200';

const CARD_LIGHT_CLASS =
  'glass-panel rounded-[22px] border hover:border-[#FF5B1F]/35 transition-colors duration-200';

const CONDENSED_FONT: React.CSSProperties = {
  fontFamily: '"Barlow Condensed", "Outfit", sans-serif',
};

const MOODS: MoodConfig[] = [
  { id: 'Electric', label: 'Electric', icon: Zap, quote: 'High cognitive flow and creative drive.' },
  { id: 'Excellent', label: 'Excellent', icon: Sparkles, quote: 'Thriving, balanced, and productive.' },
  { id: 'Centered', label: 'Centered', icon: Heart, quote: 'Calm clarity and mindful focus.' },
  { id: 'Neutral', label: 'Neutral', icon: Meh, quote: 'Balanced baseline frame.' },
  { id: 'Melancholy', label: 'Melancholy', icon: Frown, quote: 'Reflective solitude or low energy.' },
  { id: 'Intense', label: 'Intense', icon: Flame, quote: 'High pressure or sharp focus.' },
];

const PROMPT_SUGGESTIONS: { label: string; icon: React.ElementType; snippet: string }[] = [
  { label: 'Breakthrough', icon: Lightbulb, snippet: '\n\n### Key Breakthrough\n- ' },
  { label: 'Blockers', icon: AlertTriangle, snippet: '\n\n### Focus Blockers\n- ' },
  { label: 'Priorities', icon: Target, snippet: '\n\n### Top Priorities for Tomorrow\n1. \n2. \n3. ' },
  { label: 'Mindset', icon: Brain, snippet: '\n\n### Mindset Note\n- ' },
];

export const JournalView: React.FC<JournalViewProps> = ({
  entries = [],
  onSave,
  onDelete,
  onCancel,
  isBlackText = false,
}) => {
  const isLight = Boolean(isBlackText);
  const cardClass = isLight ? CARD_LIGHT_CLASS : CARD_DARK_CLASS;
  const headingClass = isLight ? 'text-zinc-900' : 'text-zinc-200';
  const primaryTextClass = isLight ? 'text-zinc-900' : 'text-white';
  const mutedClass = isLight ? 'text-zinc-500' : 'text-zinc-400';
  const subtleClass = isLight ? 'text-zinc-500' : 'text-zinc-500';
  const dividerClass = isLight ? 'border-black/[0.08]' : 'border-white/[0.06]';
  const fieldClass = isLight
    ? 'bg-white/75 border border-black/[0.08] focus:border-[#FF5B1F]/55 text-zinc-900 placeholder:text-zinc-400'
    : 'bg-black/35 border border-white/[0.08] focus:border-[#FF5B1F]/45 text-zinc-100 placeholder:text-zinc-500';

  const [activeTab, setActiveTab] = useState<'write' | 'archive'>('write');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  const [feeling, setFeeling] = useState('');
  const [selectedMood, setSelectedMood] = useState('Excellent');
  const [gratitude, setGratitude] = useState(['', '', '']);
  const [notes, setNotes] = useState('');
  const [todos, setTodos] = useState<JournalTodoItem[]>(loadPlannerTodos);
  const [todoInput, setTodoInput] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());

  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<string>('ALL');

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const resetForm = () => {
    setEditingEntryId(null);
    setFeeling('');
    setSelectedMood('Excellent');
    setGratitude(['', '', '']);
    setNotes('');
  };

  const handleStartNewReflection = () => {
    resetForm();
    setActiveTab('write');
  };

  const handleEditEntry = (entry: JournalEntry) => {
    setEditingEntryId(entry.id);
    setNotes(entry.notes || '');
    setFeeling(entry.feeling || '');
    setSelectedMood(entry.mood || 'Excellent');
    setGratitude([entry.gratitude?.[0] || '', entry.gratitude?.[1] || '', entry.gratitude?.[2] || '']);
    setActiveTab('write');
  };

  const handleGratitudeChange = (index: number, value: string) => {
    setGratitude((prev) => prev.map((g, i) => (i === index ? value : g)));
  };

  const updateTodos = (next: JournalTodoItem[]) => {
    setTodos(next);
    savePlannerTodos(next);
  };

  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoInput.trim()) return;
    updateTodos([...todos, { id: `l-${Date.now()}`, text: todoInput.trim(), done: false }]);
    setTodoInput('');
  };

  const handleSave = () => {
    if (!notes.trim() && gratitude.every((g) => !g.trim()) && !feeling.trim()) {
      alert('Please add some thoughts or gratitude points before saving.');
      return;
    }

    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    onSave({
      id: editingEntryId || undefined,
      date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
      feeling,
      mood: selectedMood,
      gratitude: gratitude.filter((g) => g.trim() !== ''),
      notes,
      tags: [],
    });

    resetForm();
    setActiveTab('archive');
  };

  const wordCount = useMemo(() => {
    const trimmed = notes.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [notes]);

  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const filteredEntries = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return entries.filter((entry) => {
      const matchesSearch =
        !q ||
        entry.notes.toLowerCase().includes(q) ||
        entry.feeling.toLowerCase().includes(q) ||
        entry.gratitude.some((g) => g.toLowerCase().includes(q)) ||
        entry.tags.some((t) => t.toLowerCase().includes(q));
      const matchesMood = moodFilter === 'ALL' || entry.mood.toLowerCase() === moodFilter.toLowerCase();
      return matchesSearch && matchesMood;
    });
  }, [entries, searchQuery, moodFilter]);

  const totalGratitudesCount = useMemo(
    () => entries.reduce((acc, curr) => acc + (curr.gratitude?.length || 0), 0),
    [entries]
  );

  const currentMoodObj =
    MOODS.find((m) => m.label.toLowerCase() === selectedMood.toLowerCase()) || MOODS[1];

  const filledGratitudes = gratitude.filter((g) => g.trim() !== '').length;
  const wordGoalPct = Math.min(100, Math.round((wordCount / 100) * 100));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`preserve-case-scope w-full h-full px-3.5 sm:px-5 py-2.5 overflow-hidden flex flex-col font-sans gap-2.5 ${primaryTextClass}`}
    >
      {/* UNIFIED SECTION HEADER */}
      <SectionHeader
        title="Journal & Reflection"
        badge={editingEntryId ? 'Editing' : 'Ready'}
        isLight={isLight}
        icon={<PencilLine size={18} />}
        subtitle={
          <>
            <span>{currentTime.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
            <span className="opacity-50">·</span>
            <span className="tabular-nums">{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </>
        }
        actions={
          <>
            <div
              className={`flex items-center gap-1 p-1 rounded-full border ${
                isLight ? 'bg-black/[0.04] border-black/[0.08]' : 'bg-black/40 border-white/[0.08]'
              }`}
            >
              <button
                type="button"
                onClick={handleStartNewReflection}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'write' && !editingEntryId
                    ? isLight
                      ? 'bg-[#FF5B1F] text-white shadow-[0_2px_10px_rgba(255,91,31,0.3)]'
                      : 'bg-white text-black shadow-sm'
                    : isLight
                    ? 'text-zinc-600 hover:text-zinc-900'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <PencilLine size={13} />
                <span>Write</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('archive')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'archive'
                    ? isLight
                      ? 'bg-[#FF5B1F] text-white shadow-[0_2px_10px_rgba(255,91,31,0.3)]'
                      : 'bg-white text-black shadow-sm'
                    : isLight
                    ? 'text-zinc-600 hover:text-zinc-900'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <BookOpen size={13} />
                <span>Archive</span>
                {entries.length > 0 && (
                  <span
                    className={`px-1.5 rounded-full text-[10px] font-mono ${
                      activeTab === 'archive'
                        ? isLight
                          ? 'bg-white/25 text-white font-bold'
                          : 'bg-black/15 text-black font-bold'
                        : isLight
                        ? 'bg-black/[0.08] text-zinc-700'
                        : 'bg-white/10 text-zinc-300'
                    }`}
                  >
                    {entries.length}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onCancel}
              aria-label="Close Journal"
              className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white/80 hover:bg-white border-black/[0.10] text-zinc-600 hover:text-zinc-900'
                  : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              <X size={15} />
            </button>
          </>
        }
      />

      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
      {/* WRITE TAB */}
      {activeTab === 'write' && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 h-full min-h-0 overflow-hidden"
        >
          {/* Left 8 cols: Deep Reflection Editor */}
          <section className={`lg:col-span-8 ${cardClass} p-4 sm:p-5 flex flex-col justify-between h-full min-h-0 overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 shrink-0">
              <div>
                <h2 className={`text-[11px] font-bold uppercase tracking-[0.14em] flex items-center gap-2 ${headingClass}`}>
                  <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                    <Feather size={12} />
                  </span>
                  {editingEntryId ? 'Edit Reflection' : 'Deep Reflection'}
                </h2>
                <p className={`text-xs mt-0.5 ${mutedClass}`}>
                  Express breakthroughs, ideas, or lessons learned today.
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {PROMPT_SUGGESTIONS.map((p) => {
                  const Icon = p.icon;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setNotes((prev) => prev + p.snippet)}
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                        isLight
                          ? 'bg-white/75 hover:bg-[#FF5B1F]/10 border-black/[0.08] hover:border-[#FF5B1F]/35 text-zinc-700 hover:text-[#C2410C]'
                          : 'bg-white/[0.04] hover:bg-[#FF5B1F]/15 border-white/[0.08] hover:border-[#FF5B1F]/35 text-zinc-300 hover:text-orange-100'
                      }`}
                    >
                      <Icon size={12} className="text-[#FF5B1F]" />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={`flex-1 min-h-0 rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between overflow-hidden transition-colors ${
                isLight
                  ? 'bg-white/65 border-black/[0.08] focus-within:border-[#FF5B1F]/50 shadow-[inset_0_1px_4px_rgba(0,0,0,0.03)]'
                  : 'bg-black/30 border-white/[0.07] focus-within:border-[#FF5B1F]/45'
              }`}
            >
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={`w-full flex-1 min-h-0 overflow-y-auto no-scrollbar !bg-transparent !border-0 !shadow-none !backdrop-blur-none outline-none resize-none text-[14px] sm:text-[15px] leading-relaxed font-sans ${
                  isLight ? 'text-zinc-900 placeholder:text-zinc-400' : 'text-zinc-100 placeholder:text-zinc-500'
                }`}
                placeholder="Write freely... What insights, milestones, or thoughts occurred today?"
              />
              <div className={`pt-2.5 mt-2 border-t shrink-0 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono ${dividerClass} ${subtleClass}`}>
                <div className="flex items-center gap-3">
                  <span>{wordCount} words</span>
                  <span>·</span>
                  <span>{notes.length} chars</span>
                  <span>·</span>
                  <span>{readingTime} min read</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5">
                    <div className={`w-20 h-1.5 rounded-full overflow-hidden ${isLight ? 'bg-black/[0.07]' : 'bg-white/[0.08]'}`}>
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FF9B6A] to-[#FF5B1F] transition-all duration-300"
                        style={{ width: `${wordGoalPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] tabular-nums">{wordGoalPct}%</span>
                  </div>
                  {notes.trim().length > 0 && (
                    <span className="text-[#FF5B1F] font-semibold flex items-center gap-1">
                      <CheckCircle2 size={12} /> Draft active
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 shrink-0">
              <button
                type="button"
                onClick={onCancel}
                className={`px-5 py-2 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white/80 hover:bg-white border-black/[0.10] text-zinc-700 hover:text-zinc-900'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-300 hover:text-white'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex items-center gap-2 px-6 py-2 rounded-full bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs tracking-wide shadow-[0_0_20px_rgba(255,91,31,0.35)] active:scale-95 transition-all cursor-pointer"
              >
                <Save size={14} />
                <span>{editingEntryId ? 'Update Reflection' : 'Save Reflection'}</span>
              </button>
            </div>
          </section>

          {/* Right 4 cols: Mood, Gratitude, Tags & Session Snapshot */}
          <div className="lg:col-span-4 h-full min-h-0 flex flex-col gap-2.5 overflow-hidden">
            {/* Emotional State */}
            <section className={`${cardClass} p-3.5 sm:p-4 space-y-2.5 shrink-0`}>
              <div className="flex items-center justify-between">
                <h2 className={`text-[11px] font-bold uppercase tracking-[0.14em] flex items-center gap-2 ${headingClass}`}>
                  <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                    <Smile size={12} />
                  </span>
                  Emotional State
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                    isLight
                      ? 'bg-[#FF5B1F]/10 text-[#C2410C] border-[#FF5B1F]/30'
                      : 'bg-[#FF5B1F]/15 text-[#FF8A5B] border-[#FF5B1F]/30'
                  }`}
                >
                  {selectedMood}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {MOODS.map((m) => {
                  const isSelected = selectedMood.toLowerCase() === m.label.toLowerCase();
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMood(m.label)}
                      className={`p-2 rounded-xl border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                        isSelected
                          ? isLight
                            ? 'bg-[#FF5B1F]/12 border-[#FF5B1F]/45 text-[#9A3412] shadow-[0_4px_14px_rgba(255,91,31,0.14)]'
                            : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/45 text-white shadow-[0_0_16px_rgba(255,91,31,0.16)]'
                          : isLight
                          ? 'bg-white/60 border-black/[0.07] text-zinc-600 hover:border-[#FF5B1F]/35 hover:text-zinc-900'
                          : 'bg-white/[0.025] border-white/[0.07] text-zinc-400 hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <Icon size={15} className={isSelected ? 'text-[#FF5B1F]' : ''} />
                      <span className="text-[11px] font-medium">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <p
                className={`text-[11px] rounded-xl px-2.5 py-1.5 flex items-center gap-2 border ${
                  isLight
                    ? 'bg-[#FF5B1F]/[0.06] border-[#FF5B1F]/20 text-zinc-700'
                    : 'bg-black/30 border-white/[0.06] text-zinc-400'
                }`}
              >
                <Sparkles size={12} className="text-[#FF5B1F] shrink-0" />
                <span className="truncate">{currentMoodObj.quote}</span>
              </p>

              <input
                type="text"
                value={feeling}
                onChange={(e) => setFeeling(e.target.value)}
                placeholder="Core state note (optional)..."
                className={`w-full px-3 py-1.5 rounded-xl text-xs outline-none ${fieldClass}`}
              />
            </section>

            {/* Gratitude Anchors */}
            <section className={`${cardClass} p-3.5 sm:p-4 space-y-2 shrink-0`}>
              <div className="flex items-center justify-between">
                <h2 className={`text-[11px] font-bold uppercase tracking-[0.14em] flex items-center gap-2 ${headingClass}`}>
                  <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                    <Sun size={12} />
                  </span>
                  Gratitude Anchors
                </h2>
                <span className={`text-[10px] font-mono tabular-nums ${subtleClass}`}>
                  {filledGratitudes}/3 pillars
                </span>
              </div>

              <div className="space-y-1.5">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded-lg font-mono font-bold text-[10px] flex items-center justify-center shrink-0 border ${
                        gratitude[i].trim()
                          ? 'bg-[#FF5B1F] border-[#FF5B1F] text-white'
                          : isLight
                          ? 'bg-[#FF5B1F]/10 border-[#FF5B1F]/25 text-[#C2410C]'
                          : 'bg-[#FF5B1F]/15 border-[#FF5B1F]/25 text-[#FF8A5B]'
                      }`}
                    >
                      0{i + 1}
                    </span>
                    <input
                      type="text"
                      value={gratitude[i]}
                      onChange={(e) => handleGratitudeChange(i, e.target.value)}
                      placeholder={
                        i === 0
                          ? 'A win or obstacle overcome...'
                          : i === 1
                          ? 'A person or helpful insight...'
                          : 'A simple comfort or routine...'
                      }
                      className={`flex-1 px-3 py-1.5 rounded-xl text-xs outline-none ${fieldClass}`}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* To-Do List (synced with Dashboard) */}
            <section className={`${cardClass} p-3.5 sm:p-4 space-y-2 flex-1 min-h-0 flex flex-col overflow-hidden`}>
              <div className="flex items-center justify-between shrink-0">
                <h2 className={`text-[11px] font-bold uppercase tracking-[0.14em] flex items-center gap-2 ${headingClass}`}>
                  <span className="w-5 h-5 rounded-full bg-[#FF5B1F]/15 text-[#FF5B1F] flex items-center justify-center">
                    <ListTodo size={12} />
                  </span>
                  To-Do List
                </h2>
                <span className={`text-[10px] font-mono tabular-nums ${subtleClass}`}>
                  {todos.filter((t) => !t.done).length} open
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-1 pr-0.5">
                {todos.length > 0 ? (
                  todos.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between gap-2.5 py-1.5 px-1.5 -mx-1.5 rounded-xl border-b border-dashed last:border-b-0 group transition-colors ${dividerClass} ${
                        isLight ? 'hover:bg-black/[0.03]' : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateTodos(todos.map((t) => (t.id === item.id ? { ...t, done: !t.done } : t)))
                        }
                        aria-label={`Toggle ${item.text}`}
                        className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                          item.done
                            ? 'bg-[#FF5B1F] border-[#FF5B1F] text-white'
                            : isLight
                            ? 'bg-white/70 border-black/20 hover:border-[#FF5B1F]/70'
                            : 'bg-transparent border-white/20 hover:border-[#FF5B1F]/70'
                        }`}
                      >
                        {item.done && <Check size={10} strokeWidth={3} />}
                      </button>
                      <span
                        className={`text-xs flex-1 truncate ${
                          item.done ? `${subtleClass} line-through` : isLight ? 'text-zinc-800' : 'text-zinc-100'
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateTodos(todos.filter((t) => t.id !== item.id))}
                        aria-label={`Delete ${item.text}`}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-zinc-500 hover:text-rose-500 transition-all cursor-pointer shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))
                ) : (
                  <div className={`text-[11px] py-2 text-center ${subtleClass}`}>
                    No tasks yet. Add one below.
                  </div>
                )}
              </div>

              <form onSubmit={handleAddTodo} className="shrink-0">
                <input
                  type="text"
                  value={todoInput}
                  onChange={(e) => setTodoInput(e.target.value)}
                  placeholder="Add a task and press Enter..."
                  className={`w-full px-3 py-1.5 rounded-xl text-xs outline-none ${fieldClass}`}
                />
              </form>
            </section>

            {/* Reflection Summary Snapshot */}
            <section className={`${cardClass} p-3 shrink-0`}>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div
                  className={`rounded-xl py-2 px-2 border ${
                    isLight ? 'bg-white/65 border-black/[0.06]' : 'bg-white/[0.03] border-white/[0.06]'
                  }`}
                >
                  <div style={CONDENSED_FONT} className={`text-xl font-black leading-none tabular-nums ${primaryTextClass}`}>
                    {entries.length}
                  </div>
                  <div className={`text-[10px] mt-0.5 ${subtleClass}`}>Entries</div>
                </div>
                <div
                  className={`rounded-xl py-2 px-2 border ${
                    isLight ? 'bg-white/65 border-black/[0.06]' : 'bg-white/[0.03] border-white/[0.06]'
                  }`}
                >
                  <div style={CONDENSED_FONT} className="text-xl font-black leading-none tabular-nums text-[#FF5B1F]">
                    {totalGratitudesCount}
                  </div>
                  <div className={`text-[10px] mt-0.5 ${subtleClass}`}>Gratitude</div>
                </div>
                <div
                  className={`rounded-xl py-2 px-2 border ${
                    isLight ? 'bg-white/65 border-black/[0.06]' : 'bg-white/[0.03] border-white/[0.06]'
                  }`}
                >
                  <div style={CONDENSED_FONT} className={`text-xl font-black leading-none tabular-nums ${primaryTextClass}`}>
                    {wordCount}
                  </div>
                  <div className={`text-[10px] mt-0.5 ${subtleClass}`}>Words</div>
                </div>
              </div>
            </section>
          </div>
        </motion.div>
      )}

      {/* ARCHIVE TAB */}
      {activeTab === 'archive' && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-3 flex-1 h-full min-h-0 overflow-hidden"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
            <div className={`${cardClass} p-4 flex items-center gap-3.5`}>
              <div className="w-10 h-10 rounded-xl bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF5B1F] flex items-center justify-center">
                <BookOpen size={18} />
              </div>
              <div>
                <div style={CONDENSED_FONT} className={`text-2xl font-black leading-none tabular-nums ${primaryTextClass}`}>
                  {entries.length}
                </div>
                <span className={`text-xs ${mutedClass}`}>Reflections saved</span>
              </div>
            </div>

            <div className={`${cardClass} p-4 flex items-center gap-3.5`}>
              <div className="w-10 h-10 rounded-xl bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF5B1F] flex items-center justify-center">
                <Sun size={18} />
              </div>
              <div>
                <div style={CONDENSED_FONT} className={`text-2xl font-black leading-none tabular-nums ${primaryTextClass}`}>
                  {totalGratitudesCount}
                </div>
                <span className={`text-xs ${mutedClass}`}>Gratitude anchors</span>
              </div>
            </div>

            <div className={`${cardClass} p-4 flex items-center gap-3.5`}>
              <div className="w-10 h-10 rounded-xl bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF5B1F] flex items-center justify-center">
                <TrendingUp size={18} />
              </div>
              <div>
                <div style={CONDENSED_FONT} className={`text-2xl font-black leading-none ${primaryTextClass}`}>
                  Active
                </div>
                <span className={`text-xs ${mutedClass}`}>Reflection cycle</span>
              </div>
            </div>
          </div>

          <div className={`${cardClass} p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0`}>
            <div className="relative w-full sm:w-80">
              <Search size={14} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${mutedClass}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reflections..."
                className={`w-full pl-9 pr-8 py-2 rounded-xl text-xs outline-none ${fieldClass}`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${mutedClass}`}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setMoodFilter('ALL')}
                className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-all cursor-pointer border ${
                  moodFilter === 'ALL'
                    ? isLight
                      ? 'bg-[#FF5B1F] text-white border-[#FF5B1F] font-semibold'
                      : 'bg-white text-black border-white font-semibold'
                    : isLight
                    ? 'bg-white/70 text-zinc-600 border-black/[0.08] hover:text-zinc-900'
                    : 'bg-white/[0.04] text-zinc-400 hover:text-white border-white/[0.07]'
                }`}
              >
                All moods
              </button>
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMoodFilter(m.label)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-all cursor-pointer border ${
                    moodFilter.toLowerCase() === m.label.toLowerCase()
                      ? isLight
                        ? 'bg-[#FF5B1F]/15 text-[#C2410C] border-[#FF5B1F]/40'
                        : 'bg-[#FF5B1F]/20 text-orange-100 border-[#FF5B1F]/45'
                      : isLight
                      ? 'bg-white/70 text-zinc-600 border-black/[0.08] hover:text-zinc-900'
                      : 'bg-white/[0.04] text-zinc-400 border-white/[0.07] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {filteredEntries.length > 0 ? (
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-2.5 pr-0.5">
              {filteredEntries.map((entry) => {
                const moodObj =
                  MOODS.find((m) => m.label.toLowerCase() === (entry.mood || '').toLowerCase()) || MOODS[3];
                const MoodIcon = moodObj.icon;
                const formattedDate = new Date(entry.timestamp || entry.date).toLocaleDateString(undefined, {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                });
                const formattedTime = entry.timestamp
                  ? new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : '';

                return (
                  <motion.div
                    key={entry.id}
                    layout
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => handleEditEntry(entry)}
                    className={`${cardClass} p-4 cursor-pointer group`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <span className="p-2.5 rounded-xl bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF5B1F] shrink-0">
                          <MoodIcon size={17} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-sm font-semibold group-hover:text-[#FF5B1F] transition-colors ${primaryTextClass}`}>
                              {formattedDate}
                            </span>
                            {formattedTime && (
                              <span
                                className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${
                                  isLight
                                    ? 'text-zinc-600 bg-black/[0.04] border-black/[0.08]'
                                    : 'text-zinc-400 bg-white/[0.04] border-white/[0.06]'
                                }`}
                              >
                                {formattedTime}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                isLight
                                  ? 'bg-[#FF5B1F]/10 text-[#C2410C] border-[#FF5B1F]/25'
                                  : 'bg-[#FF5B1F]/15 text-[#FF8A5B] border-[#FF5B1F]/25'
                              }`}
                            >
                              {entry.mood || 'Neutral'}
                            </span>
                          </div>
                          <p className={`text-xs truncate mt-1 ${mutedClass}`}>
                            {entry.notes || entry.feeling || entry.gratitude?.join(', ') || 'Click to edit...'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditEntry(entry);
                          }}
                          className={`px-3 py-1.5 border rounded-xl text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                            isLight
                              ? 'bg-white/80 hover:bg-white border-black/[0.10] text-zinc-700'
                              : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-200'
                          }`}
                        >
                          <Edit3 size={12} />
                          <span className="hidden sm:inline">Edit</span>
                        </button>
                        {onDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(entry.id);
                            }}
                            aria-label="Delete entry"
                            className="p-1.5 text-zinc-500 hover:text-rose-500 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className={`${cardClass} flex-1 min-h-0 p-10 text-center flex flex-col items-center justify-center`}>
              <div className="w-12 h-12 rounded-2xl bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF5B1F] flex items-center justify-center mb-4">
                <BookOpen size={22} />
              </div>
              <h3 style={CONDENSED_FONT} className={`text-2xl font-bold mb-1 ${primaryTextClass}`}>
                No reflections yet
              </h3>
              <p className={`text-xs max-w-md mb-5 ${mutedClass}`}>
                {searchQuery || moodFilter !== 'ALL'
                  ? 'No reflections match your current filter.'
                  : 'Create your first reflection to start your archive.'}
              </p>
              <button
                type="button"
                onClick={handleStartNewReflection}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs shadow-[0_0_18px_rgba(255,91,31,0.35)] cursor-pointer"
              >
                <PencilLine size={14} />
                <span>Create Reflection</span>
              </button>
            </div>
          )}
        </motion.div>
      )}
      </div>
    </motion.div>
  );
};
