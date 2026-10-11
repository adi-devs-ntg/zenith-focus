import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  PencilLine, Calendar, Clock, Smile, Meh, Frown, Zap, 
  Heart, Tag, Save, X, Plus, Sparkles, BookOpen, Trash2, Search, 
  Sun, CheckCircle2, Feather, Flame, Edit3, Activity, TrendingUp
} from 'lucide-react';
import { JournalEntry } from '../types';

interface JournalViewProps {
  entries?: JournalEntry[];
  onSave: (entry: Omit<JournalEntry, 'id' | 'timestamp'> & { id?: string }) => void;
  onDelete?: (id: string) => void;
  onCancel: () => void;
}

interface MoodConfig {
  id: string;
  label: string;
  icon: React.ElementType;
  gradient: string;
  border: string;
  text: string;
  badgeBg: string;
  quote: string;
}

// Minimalist, elegant mood settings - non-harsh, clear aesthetic
const MOODS: MoodConfig[] = [
  { 
    id: 'Electric',
    label: 'Electric', 
    icon: Zap, 
    gradient: 'from-purple-500/10 to-transparent', 
    border: 'border-purple-500/30 hover:border-purple-500/50', 
    text: 'text-purple-300', 
    badgeBg: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
    quote: 'High cognitive flow & creative drive.'
  },
  { 
    id: 'Excellent',
    label: 'Excellent', 
    icon: Sparkles, 
    gradient: 'from-emerald-500/10 to-transparent', 
    border: 'border-emerald-500/30 hover:border-emerald-500/50', 
    text: 'text-emerald-300', 
    badgeBg: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
    quote: 'Thriving, balanced, and productive.'
  },
  { 
    id: 'Centered',
    label: 'Centered', 
    icon: Heart, 
    gradient: 'from-cyan-500/10 to-transparent', 
    border: 'border-cyan-500/30 hover:border-cyan-500/50', 
    text: 'text-cyan-300', 
    badgeBg: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20',
    quote: 'Calm clarity and mindful focus.'
  },
  { 
    id: 'Neutral',
    label: 'Neutral', 
    icon: Meh, 
    gradient: 'from-amber-500/10 to-transparent', 
    border: 'border-amber-500/30 hover:border-amber-500/50', 
    text: 'text-amber-300', 
    badgeBg: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
    quote: 'Balanced baseline frame.'
  },
  { 
    id: 'Melancholy',
    label: 'Melancholy', 
    icon: Frown, 
    gradient: 'from-blue-500/10 to-transparent', 
    border: 'border-blue-500/30 hover:border-blue-500/50', 
    text: 'text-blue-300', 
    badgeBg: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
    quote: 'Reflective solitude or low energy.'
  },
  { 
    id: 'Intense',
    label: 'Intense', 
    icon: Flame, 
    gradient: 'from-rose-500/10 to-transparent', 
    border: 'border-rose-500/30 hover:border-rose-500/50', 
    text: 'text-rose-300', 
    badgeBg: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
    quote: 'High pressure or sharp focus.'
  },
];

const PRESET_TAGS = ['#deepwork', '#breakthrough', '#mindset', '#gratitude', '#wins', '#learning', '#clarity', '#ideas'];

const PROMPT_SUGGESTIONS = [
  { label: '💡 Breakthrough', snippet: '\n\n### 💡 Key Breakthrough\n- ' },
  { label: '🚧 Blockers', snippet: '\n\n### 🚧 Focus Blockers\n- ' },
  { label: '🎯 Priorities', snippet: '\n\n### 🎯 Top Priorities for Tomorrow\n1. \n2. \n3. ' },
  { label: '🌿 Mindset', snippet: '\n\n### 🌿 Mindset Note\n- ' },
];

export const JournalView: React.FC<JournalViewProps> = ({ entries = [], onSave, onDelete, onCancel }) => {
  const [activeTab, setActiveTab] = useState<'write' | 'archive'>('write');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  const [feeling, setFeeling] = useState('');
  const [selectedMood, setSelectedMood] = useState('Excellent');
  const [gratitude, setGratitude] = useState(['', '', '']);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>(['#deepwork']);
  const [customTagInput, setCustomTagInput] = useState('');
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Archive filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<string>('ALL');

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const handleStartNewReflection = () => {
    setEditingEntryId(null);
    setFeeling('');
    setGratitude(['', '', '']);
    setNotes('');
    setTags(['#deepwork']);
    setActiveTab('write');
  };

  const handleEditEntry = (entry: JournalEntry) => {
    setEditingEntryId(entry.id);
    setNotes(entry.notes || '');
    setFeeling(entry.feeling || '');
    setSelectedMood(entry.mood || 'Excellent');
    setGratitude(
      entry.gratitude && entry.gratitude.length === 3 
        ? entry.gratitude 
        : [entry.gratitude?.[0] || '', entry.gratitude?.[1] || '', entry.gratitude?.[2] || '']
    );
    setTags(entry.tags && entry.tags.length > 0 ? entry.tags : ['#deepwork']);
    setActiveTab('write');
  };

  const handleGratitudeChange = (index: number, value: string) => {
    const newGratitude = [...gratitude];
    newGratitude[index] = value;
    setGratitude(newGratitude);
  };

  const toggleTag = (tag: string) => {
    if (tags.includes(tag)) {
      setTags(tags.filter(t => t !== tag));
    } else {
      setTags([...tags, tag]);
    }
  };

  const handleAddCustomTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && customTagInput.trim()) {
      e.preventDefault();
      const formatted = customTagInput.trim().startsWith('#') ? customTagInput.trim() : `#${customTagInput.trim()}`;
      if (!tags.includes(formatted)) {
        setTags([...tags, formatted]);
      }
      setCustomTagInput('');
    }
  };

  const handleSave = () => {
    if (!notes.trim() && gratitude.every(g => !g.trim()) && !feeling.trim()) {
      alert('Please add some thoughts or gratitude points before saving.');
      return;
    }

    onSave({
      id: editingEntryId || undefined,
      date: new Date().toISOString().split('T')[0],
      feeling,
      mood: selectedMood,
      gratitude: gratitude.filter(g => g.trim() !== ''),
      notes,
      tags
    });

    // Reset form & view archive
    setEditingEntryId(null);
    setFeeling('');
    setGratitude(['', '', '']);
    setNotes('');
    setTags(['#deepwork']);
    setActiveTab('archive');
  };

  const appendPromptSnippet = (snippet: string) => {
    setNotes(prev => prev + snippet);
  };

  // Compute word and char stats
  const wordCount = useMemo(() => {
    const trimmed = notes.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [notes]);

  const readingTime = useMemo(() => {
    return Math.max(1, Math.ceil(wordCount / 200));
  }, [wordCount]);

  // Filtered Archive Entries
  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      const matchesSearch = 
        !searchQuery || 
        entry.notes.toLowerCase().includes(searchQuery.toLowerCase()) ||
        entry.feeling.toLowerCase().includes(searchQuery.toLowerCase()) ||
        entry.gratitude.some(g => g.toLowerCase().includes(searchQuery.toLowerCase())) ||
        entry.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesMood = moodFilter === 'ALL' || entry.mood.toLowerCase() === moodFilter.toLowerCase();

      return matchesSearch && matchesMood;
    });
  }, [entries, searchQuery, moodFilter]);

  // Analytics
  const totalGratitudesCount = useMemo(() => {
    return entries.reduce((acc, curr) => acc + (curr.gratitude?.length || 0), 0);
  }, [entries]);

  const currentMoodObj = MOODS.find(m => m.label.toLowerCase() === selectedMood.toLowerCase()) || MOODS[0];

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full h-full text-white px-4 md:px-6 pt-2 pb-6 overflow-y-auto no-scrollbar scroll-smooth flex flex-col font-sans space-y-6"
    >
      {/* 🌿 MINIMALIST TOP CONTROLS BAR */}
      <div className="w-full shrink-0 flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/[0.04] border border-white/10 rounded-xl flex items-center justify-center text-emerald-400">
            <PencilLine size={20} />
          </div>
          <h2 className="text-lg md:text-xl font-extrabold tracking-tight text-white">
            Journal & Reflection
          </h2>
        </div>

        {/* CONTROLS & NAVIGATION TABS */}
        <div className="flex items-center gap-2">
          <div className="flex bg-white/[0.03] p-1 rounded-xl border border-white/10">
            <button
              onClick={handleStartNewReflection}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'write' && !editingEntryId
                  ? 'bg-white text-black font-bold shadow-sm'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <PencilLine size={13} />
              <span>New Reflection</span>
            </button>
            <button
              onClick={() => setActiveTab('archive')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all relative ${
                activeTab === 'archive'
                  ? 'bg-white text-black font-bold shadow-sm'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <BookOpen size={13} />
              <span>Archive</span>
              {entries.length > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  activeTab === 'archive' ? 'bg-black/20 text-black font-bold' : 'bg-white/10 text-gray-300'
                }`}>
                  {entries.length}
                </span>
              )}
            </button>
          </div>

          <button
            onClick={onCancel}
            className="p-2 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 rounded-xl text-gray-400 hover:text-white transition-all"
            title="Close Journal"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* TIME STAMP & STATUS STRIP */}
      <div className="w-full bg-white/[0.02] border border-white/10 rounded-2xl p-3.5 mb-8 flex flex-wrap items-center justify-between gap-4 font-mono text-xs text-gray-400 px-6">
        <div className="flex items-center gap-3">
          <Calendar size={14} className="text-gray-400" />
          <span className="text-gray-300 font-medium">
            {currentTime.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
          </span>
        </div>
        <div className="hidden sm:block w-px h-4 bg-white/10" />
        <div className="flex items-center gap-3">
          <Clock size={14} className="text-gray-400" />
          <span className="text-gray-200 font-bold">
            {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div className="hidden sm:block w-px h-4 bg-white/10" />
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="text-emerald-400 font-semibold tracking-wider text-[10px] uppercase">
            {editingEntryId ? 'Editing Entry' : 'Ready'}
          </span>
        </div>
      </div>

      {/* TAB CONTENT: WRITE MODE */}
      {activeTab === 'write' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="space-y-8"
        >
          {/* 🌟 1. FULL WIDTH AT THE TOP: DEEP REFLECTION & STREAM OF THOUGHT */}
          <section className="w-full bg-white/[0.02] border border-white/10 rounded-3xl p-6 md:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
                      <Feather size={16} className="text-emerald-400" />
                      {editingEntryId ? 'Edit Reflection' : 'Deep Reflection'}
                    </h2>
                    {editingEntryId && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        Editing Mode
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Express breakthroughs, ideas, or lessons learned today.</p>
                </div>

                {/* PROMPT QUICK INJECTORS */}
                <div className="flex items-center gap-2 flex-wrap">
                  {PROMPT_SUGGESTIONS.map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => appendPromptSnippet(p.snippet)}
                      className="px-2.5 py-1 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 rounded-xl text-[11px] font-medium text-gray-300 hover:text-white transition-all"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* TEXT AREA */}
              <div className="relative rounded-2xl bg-black/40 border border-white/10 p-5 focus-within:border-emerald-500/40 transition-all min-h-[400px] flex flex-col justify-between">
                <textarea 
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={14}
                  className="w-full h-full min-h-[330px] bg-transparent outline-none resize-none text-base font-normal tracking-wide text-gray-100 leading-relaxed placeholder:text-gray-600 font-sans"
                  placeholder="Write freely... What insights, milestones, or thoughts occurred today?"
                />

                {/* EDITOR BOTTOM METRICS */}
                <div className="pt-4 mt-2 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-gray-500">
                  <div className="flex items-center gap-4">
                    <span>{wordCount} WORDS</span>
                    <span>•</span>
                    <span>{notes.length} CHARS</span>
                    <span>•</span>
                    <span>EST. {readingTime} MIN READ</span>
                  </div>
                  {notes.trim().length > 0 && (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 size={12} /> Draft Active
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 🌟 2. BELOW REFLECTION: 2-COLUMN GRID (EMOTIONAL STATE ON LEFT, GRATITUDE & TAGS ON RIGHT) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* LEFT 7 COLS: EMOTIONAL STATE & ENERGY + CORE STATE NOTE */}
            <div className="lg:col-span-7 space-y-8 flex flex-col justify-between">
              {/* MOOD SELECTOR SECTION */}
              <section className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 md:p-8 shadow-sm flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
                        <Smile size={16} className="text-emerald-400" />
                        Emotional State & Energy
                      </h2>
                      <p className="text-xs text-gray-400 mt-1">Select the state that best matches your current mental frame.</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${currentMoodObj.badgeBg}`}>
                      {selectedMood}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-4 mb-6">
                    {MOODS.map((m) => {
                      const isSelected = selectedMood.toLowerCase() === m.label.toLowerCase();
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          onClick={() => setSelectedMood(m.label)}
                          className={`relative group p-4 rounded-2xl border transition-all flex flex-col items-center justify-center gap-3 text-center ${
                            isSelected
                              ? `bg-white/[0.06] ${m.border} scale-[1.02]`
                              : 'bg-white/[0.02] border-white/5 text-gray-400 hover:border-white/20 hover:bg-white/[0.04] hover:text-white'
                          }`}
                        >
                          <div className={`p-2.5 rounded-xl transition-all ${
                            isSelected ? 'bg-white/10 ' + m.text : 'bg-white/5 text-gray-400 group-hover:text-white'
                          }`}>
                            <Icon size={20} />
                          </div>
                          <span className={`text-xs font-semibold ${isSelected ? 'text-white' : ''}`}>
                            {m.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Mood Insight Quote */}
                  <div className="p-3.5 rounded-2xl bg-black/30 border border-white/5 flex items-center gap-3 text-xs text-gray-400 font-mono">
                    <Sparkles size={14} className="text-emerald-400 shrink-0" />
                    <span>{currentMoodObj.quote}</span>
                  </div>
                </div>

                {/* EMOTIONAL SUMMARY DETAIL INPUT */}
                <div className="mt-6 pt-6 border-t border-white/10">
                  <label className="text-xs font-medium text-gray-300 uppercase tracking-wider block mb-2">
                    Core State Note (Optional)
                  </label>
                  <input 
                    type="text"
                    value={feeling}
                    onChange={(e) => setFeeling(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 px-4 py-2.5 rounded-xl outline-none focus:border-emerald-500/40 transition-all text-sm text-gray-200 placeholder:text-gray-600 font-sans"
                    placeholder="e.g., Feeling focused after finishing the core module..."
                  />
                </div>
              </section>
            </div>

            {/* RIGHT 5 COLS: GRATITUDE ANCHORS & TAGS */}
            <div className="lg:col-span-5 space-y-8 flex flex-col justify-between">
              {/* GRATITUDE ANCHORS */}
              <section className="bg-white/[0.02] border border-white/10 rounded-3xl p-6 md:p-8 shadow-sm flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-gray-200 flex items-center gap-2">
                      <Sun size={16} className="text-amber-400" />
                      Gratitude Anchors
                    </h2>
                    <span className="text-[10px] font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/10">
                      3 PILLARS
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mb-6">Anchor 3 specific things you are grateful for right now.</p>

                  <div className="space-y-4">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="group relative">
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-xl bg-white/5 border border-white/10 text-amber-300 font-mono font-semibold text-xs flex items-center justify-center shrink-0">
                            0{i + 1}
                          </span>
                          <input 
                            type="text"
                            value={gratitude[i]}
                            onChange={(e) => handleGratitudeChange(i, e.target.value)}
                            className="flex-1 bg-black/40 border border-white/10 focus:border-amber-500/40 px-4 py-2.5 rounded-xl outline-none transition-all text-sm font-medium text-gray-200 placeholder:text-gray-600 font-sans"
                            placeholder={
                              i === 0 ? "1. A win or obstacle overcome..." :
                              i === 1 ? "2. A person or helpful insight..." :
                              "3. A simple comfort or routine..."
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* TAGS & CATEGORIZATION */}
                <div className="mt-8 pt-6 border-t border-white/10">
                  <label className="text-xs font-medium text-gray-300 uppercase tracking-wider block mb-3 flex items-center gap-2">
                    <Tag size={13} className="text-gray-400" />
                    Categorization Tags
                  </label>

                  {/* ACTIVE TAGS */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {tags.map(t => (
                      <span key={t} className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-white/[0.05] border border-white/10 text-gray-300 rounded-lg text-xs font-mono">
                        {t}
                        <button onClick={() => toggleTag(t)} className="hover:text-white ml-1">
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>

                  {/* PRESET TAG CHIPS */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {PRESET_TAGS.map(pt => {
                      const isSelected = tags.includes(pt);
                      return (
                        <button
                          key={pt}
                          onClick={() => toggleTag(pt)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-mono transition-all ${
                            isSelected 
                              ? 'bg-white/10 text-white border border-white/20' 
                              : 'bg-white/[0.02] text-gray-400 border border-white/5 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          {pt}
                        </button>
                      );
                    })}
                  </div>

                  {/* CUSTOM TAG INPUT */}
                  <input
                    type="text"
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={handleAddCustomTag}
                    placeholder="Type tag and press Enter..."
                    className="w-full bg-black/40 border border-white/10 px-3 py-2 rounded-xl text-xs outline-none focus:border-white/30 text-gray-200 placeholder:text-gray-600 font-mono"
                  />
                </div>
              </section>
            </div>
          </div>

          {/* BOTTOM SAVE & ACTION BAR */}
          <div className="flex items-center justify-between gap-4 pt-4 pb-12">
            <button 
              onClick={onCancel}
              className="px-6 py-3 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 rounded-xl text-xs font-semibold text-gray-400 hover:text-white transition-all"
            >
              Cancel
            </button>

            <button 
              onClick={handleSave}
              className="flex items-center justify-center gap-2 px-8 py-3.5 bg-white text-black font-bold text-xs uppercase tracking-wider rounded-2xl hover:bg-gray-200 active:scale-95 transition-all shadow-md"
            >
              <Save size={16} /> 
              <span>{editingEntryId ? 'Update Reflection' : 'Save Reflection'}</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* TAB CONTENT: ARCHIVE MODE */}
      {activeTab === 'archive' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="space-y-8 font-sans"
        >
          {/* ARCHIVE STATS SUMMARY BANNER */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 text-emerald-400 flex items-center justify-center">
                <BookOpen size={20} />
              </div>
              <div>
                <span className="text-xl font-bold font-mono text-white">{entries.length}</span>
                <span className="text-xs text-gray-400 block font-medium">Reflections Saved</span>
              </div>
            </div>

            <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 text-amber-400 flex items-center justify-center">
                <Sun size={20} />
              </div>
              <div>
                <span className="text-xl font-bold font-mono text-white">{totalGratitudesCount}</span>
                <span className="text-xs text-gray-400 block font-medium">Gratitude Anchors</span>
              </div>
            </div>

            <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/10 text-blue-400 flex items-center justify-center">
                <TrendingUp size={20} />
              </div>
              <div>
                <span className="text-xl font-bold font-mono text-white">Active</span>
                <span className="text-xs text-gray-400 block font-medium">Reflection Cycle</span>
              </div>
            </div>
          </div>

          {/* SEARCH & FILTER CONTROLS */}
          <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* SEARCH INPUT */}
            <div className="relative w-full sm:w-80">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search reflections..."
                className="w-full bg-black/40 border border-white/10 pl-10 pr-4 py-2 rounded-xl text-xs text-gray-200 outline-none focus:border-white/30 transition-all font-mono"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">
                  <X size={13} />
                </button>
              )}
            </div>

            {/* MOOD FILTER CHIPS */}
            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              <button
                onClick={() => setMoodFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  moodFilter === 'ALL'
                    ? 'bg-white text-black font-bold'
                    : 'bg-white/[0.03] text-gray-400 border border-white/5 hover:text-white'
                }`}
              >
                All Moods
              </button>
              {MOODS.map(m => (
                <button
                  key={m.id}
                  onClick={() => setMoodFilter(m.label)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all shrink-0 ${
                    moodFilter.toLowerCase() === m.label.toLowerCase()
                      ? `${m.badgeBg} border font-bold`
                      : 'bg-white/[0.03] text-gray-400 border border-white/5 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 🌟 ENTRIES LIST */}
          {filteredEntries.length > 0 ? (
            <div className="space-y-3">
              {filteredEntries.map((entry) => {
                const moodObj = MOODS.find(m => m.label.toLowerCase() === (entry.mood || '').toLowerCase()) || MOODS[3];
                const MoodIcon = moodObj.icon;
                const formattedDate = new Date(entry.timestamp || entry.date).toLocaleDateString(undefined, {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                });
                const formattedTime = entry.timestamp 
                  ? new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : '';

                return (
                  <motion.div
                    key={entry.id}
                    layout
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={() => handleEditEntry(entry)}
                    className="bg-white/[0.02] border border-white/10 hover:border-white/20 hover:bg-white/[0.04] rounded-2xl p-4 shadow-sm transition-all group cursor-pointer relative overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <span className={`p-2.5 rounded-xl border shrink-0 ${moodObj.badgeBg}`}>
                          <MoodIcon size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                              {formattedDate}
                            </span>
                            {formattedTime && (
                              <span className="text-[11px] font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
                                {formattedTime}
                              </span>
                            )}
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${moodObj.badgeBg}`}>
                              {entry.mood || 'Neutral'}
                            </span>
                          </div>

                          {/* PREVIEW LINE */}
                          <p className="text-xs text-gray-400 truncate mt-1 max-w-[600px] md:max-w-[900px]">
                            {entry.notes || entry.feeling || (entry.gratitude && entry.gratitude.join(', ')) || 'Click to edit...'}
                          </p>
                        </div>
                      </div>

                      {/* EDIT & DELETE ACTIONS */}
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditEntry(entry);
                          }}
                          className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5"
                        >
                          <Edit3 size={13} />
                          <span className="hidden sm:inline">Edit</span>
                        </button>

                        {onDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDelete(entry.id);
                            }}
                            className="p-1.5 text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all"
                            title="Delete entry"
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
            /* EMPTY ARCHIVE STATE */
            <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-12 text-center flex flex-col items-center justify-center min-h-[300px]">
              <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/10 text-gray-400 flex items-center justify-center mb-4">
                <BookOpen size={26} />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">No Reflections Found</h3>
              <p className="text-xs text-gray-400 max-w-md mb-6">
                {searchQuery || moodFilter !== 'ALL'
                  ? 'No reflections match your search query.'
                  : 'Your archive is empty. Create your first reflection to start your journal.'}
              </p>
              <button
                onClick={handleStartNewReflection}
                className="flex items-center gap-2 px-5 py-2.5 bg-white text-black font-bold text-xs rounded-xl hover:bg-gray-200 transition-all shadow-md uppercase tracking-wider"
              >
                <PencilLine size={15} />
                <span>Create Reflection</span>
              </button>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
};
