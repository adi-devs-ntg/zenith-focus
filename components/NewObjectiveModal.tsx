import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Bell, Zap, Repeat, X, Play, Pencil, Trash2, Check, Minus, Plus } from 'lucide-react';
import { Task, ScheduledItem } from '../types';
import { usePopupSpeech } from '../hooks/usePopupSpeech';
import {
  Time12hPicker,
  format12h,
  from24h,
  to24h,
  formatTimePreview,
  type Time12h,
} from './Time12hPicker';

export { format12h, from24h, to24h, formatTimePreview, type Time12h };

export interface NewObjectiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTask: (task: Omit<Task, 'id' | 'totalTimeSpent' | 'completed'>) => void;
  scheduledItems?: ScheduledItem[];
  onUpdateSchedule?: (items: ScheduledItem[]) => void;
  onStartScheduledItem?: (item: ScheduledItem) => void;
  initialTab?: 'create' | 'list';
}

const DURATION_OPTIONS = [15, 25, 45, 60, 90];

const CATEGORY_OPTIONS = [
  { id: 'focus', label: 'Focus' },
  { id: 'study', label: 'Study' },
  { id: 'work', label: 'Work' },
  { id: 'habit', label: 'Habit' },
  { id: 'break', label: 'Rest' },
] as const;

const PRIORITY_OPTIONS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
] as const;

export const formatDurationLabel = (mins: number): string => {
  const m = Math.max(1, Math.min(240, Math.round(mins) || 1));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${m}m = ${h}h ${rem}m` : `${m}m = ${h}h`;
};

const getDefaultScheduledTime = (): string => {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const getDefaultScheduledDate = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
};

const clampDuration = (val: number): number => Math.max(1, Math.min(240, Math.round(val) || 1));

export const NewObjectiveModal: React.FC<NewObjectiveModalProps> = ({
  isOpen,
  onClose,
  onAddTask,
  scheduledItems,
  onUpdateSchedule,
  onStartScheduledItem,
  initialTab = 'create',
}) => {
  const hasTabs = Array.isArray(scheduledItems);
  const [activeTab, setActiveTab] = useState<'create' | 'list'>(initialTab);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [isRepeating, setIsRepeating] = useState(false);
  const [duration, setDuration] = useState(60);
  const [showCustomDuration, setShowCustomDuration] = useState(false);
  const [category, setCategory] = useState<'focus' | 'work' | 'study' | 'habit' | 'break'>('focus');
  const [isScheduled, setIsScheduled] = useState(true);
  const [scheduledTime, setScheduledTime] = useState(getDefaultScheduledTime);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Inline edit state for Upcoming Tasks tab
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTime, setEditTime] = useState('09:00');
  const [editDuration, setEditDuration] = useState(60);

  usePopupSpeech('Create a new focus objective.', isOpen, 'new-obj');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(hasTabs ? initialTab : 'create');
    }
  }, [isOpen, initialTab, hasTabs]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const activeList = (scheduledItems || []).filter((item) => !item.completed);
  const isCustomDuration = !DURATION_OPTIONS.includes(duration);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const todayDateStr = getDefaultScheduledDate();
    const formattedTime = isScheduled ? format12h(scheduledTime) : '';

    if (isScheduled && onUpdateSchedule && Array.isArray(scheduledItems)) {
      const newItem: ScheduledItem = {
        id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        targetDateTime: `${todayDateStr}T${scheduledTime}:00`,
        timeFormatted: formattedTime,
        dateFormatted: todayDateStr,
        category,
        priority,
        durationMinutes: duration,
        completed: false,
        alerted: false,
        createdAt: Date.now(),
        isRepeating,
      };
      const updated = [...scheduledItems, newItem].sort(
        (a, b) => new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime()
      );
      onUpdateSchedule(updated);
    }

    onAddTask({
      title: trimmed,
      isRepeating,
      priority,
      color: '#FF5B1F',
      defaultDuration: duration,
      category: 'objective',
      scheduledTime: isScheduled ? scheduledTime : undefined,
      scheduledDate: isScheduled ? todayDateStr : undefined,
      scheduledAlertEnabled: isScheduled,
      ...(isScheduled ? { scheduledTimeFormatted: formattedTime } : {}),
    } as Omit<Task, 'id' | 'totalTimeSpent' | 'completed'>);

    setTitle('');
    setPriority('medium');
    setIsRepeating(false);
    setDuration(60);
    setShowCustomDuration(false);
    setCategory('focus');
    setIsScheduled(true);
    setScheduledTime(getDefaultScheduledTime());

    if (hasTabs) {
      setFeedback(
        isScheduled
          ? `Armed alert for "${trimmed}" at ${formattedTime} (${isRepeating ? 'Daily' : 'Today'}).`
          : `Added objective "${trimmed}" (${formatDurationLabel(duration)}).`
      );
      setTimeout(() => setFeedback(null), 2800);
    } else {
      onClose();
    }
  };

  const handleBeginEdit = (item: ScheduledItem) => {
    const d = new Date(item.targetDateTime);
    const pad = (n: number) => n.toString().padStart(2, '0');
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditTime(!Number.isNaN(d.getTime()) ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '09:00');
    setEditDuration(item.durationMinutes || 60);
  };

  const handleSaveEdit = (item: ScheduledItem) => {
    const trimmed = editTitle.trim();
    if (!trimmed || !onUpdateSchedule || !Array.isArray(scheduledItems)) return;
    const baseDate = new Date(item.targetDateTime);
    const fallback = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const datePart = !Number.isNaN(baseDate.getTime())
      ? `${baseDate.getFullYear()}-${pad(baseDate.getMonth() + 1)}-${pad(baseDate.getDate())}`
      : `${fallback.getFullYear()}-${pad(fallback.getMonth() + 1)}-${pad(fallback.getDate())}`;
    const localIso = `${datePart}T${editTime}:00`;
    const updated = scheduledItems
      .map((entry) =>
        entry.id === item.id
          ? {
              ...entry,
              title: trimmed,
              targetDateTime: localIso,
              timeFormatted: format12h(editTime),
              dateFormatted: datePart,
              durationMinutes: clampDuration(editDuration),
              alerted: false,
            }
          : entry
      )
      .sort((a, b) => new Date(a.targetDateTime).getTime() - new Date(b.targetDateTime).getTime());
    onUpdateSchedule(updated);
    setEditingId(null);
  };

  const handleDelete = (id: string) => {
    if (!onUpdateSchedule || !Array.isArray(scheduledItems)) return;
    onUpdateSchedule(scheduledItems.filter((item) => item.id !== id));
    if (editingId === id) setEditingId(null);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] popup-backdrop flex items-center justify-center p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="popup-card preserve-case-scope w-full rounded-3xl p-6 flex flex-col max-h-[85vh] overflow-hidden relative font-sans"
        style={{ maxWidth: 'min(92vw, calc(32rem * var(--popup-scale, 1)))' }}
      >
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#FF5B1F]" />

        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#FF5B1F]/15 text-[#FF7A45] border border-[#FF5B1F]/35">
              <Calendar size={18} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Schedule Target</h2>
              <p className="text-[11px] text-zinc-400 font-normal">
                Set exact-time alerts &amp; daily routines
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Optional Tabs (Schedule New | Upcoming Tasks) */}
        {hasTabs && (
          <div className="flex items-center gap-2 p-1 bg-white/[0.03] border border-white/[0.06] rounded-2xl my-4 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'create'
                  ? 'bg-white text-black shadow-sm font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Schedule New
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-white text-black shadow-sm font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span>Upcoming Tasks</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  activeTab === 'list' ? 'bg-black/10 text-black font-bold' : 'bg-white/10 text-zinc-300'
                }`}
              >
                {activeList.length}
              </span>
            </button>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
          {!hasTabs || activeTab === 'create' ? (
            <form onSubmit={handleSubmit} className={`space-y-4 ${hasTabs ? 'pt-1' : 'pt-4'}`}>
              {/* Frequency Switcher */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-zinc-400 font-medium">Frequency</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRepeating(false)}
                    className={`py-2 px-3 rounded-2xl border text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      !isRepeating
                        ? 'bg-[#FF5B1F]/15 border-[#FF5B1F]/40 text-[#FF7A45]'
                        : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Zap size={13} />
                    <span>Today Only</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRepeating(true)}
                    className={`py-2 px-3 rounded-2xl border text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      isRepeating
                        ? 'bg-[#FF5B1F]/15 border-[#FF5B1F]/40 text-[#FF7A45]'
                        : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Repeat size={13} />
                    <span>Daily Repetitive</span>
                  </button>
                </div>
              </div>

              {/* Title Field */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-zinc-400 font-medium">Task / Objective Title</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 'Deep Focus on React', 'Study Math'..."
                  className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-2xl px-3.5 py-2.5 text-xs outline-none transition-all placeholder:text-zinc-600 font-normal"
                />
              </div>

              {/* Target Time (custom 12-hour picker) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <label className="text-[11px] text-zinc-400 font-medium">Target Time</label>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isScheduled}
                      onClick={() => setIsScheduled((prev) => !prev)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors cursor-pointer ${
                        isScheduled ? 'bg-[#FF5B1F] border-[#FF5B1F]' : 'bg-white/[0.08] border-white/15'
                      }`}
                      title={isScheduled ? 'Disable scheduled alert' : 'Enable scheduled alert'}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                          isScheduled ? 'translate-x-4 bg-white' : 'translate-x-0.5 bg-zinc-400'
                        }`}
                      />
                    </button>
                  </div>
                  {!isScheduled && <span className="text-[10px] text-zinc-500">Alert off</span>}
                </div>

                {isScheduled && (
                  <Time12hPicker
                    value={scheduledTime}
                    onChange={setScheduledTime}
                    showPresets
                    showPreview
                    isRepeating={isRepeating}
                  />
                )}
              </div>

              {/* Focus Block Length + Custom */}
              <div className="space-y-2">
                <label className="text-[11px] text-zinc-400 font-medium">Focus Block Length</label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDuration(d);
                        setShowCustomDuration(false);
                      }}
                      className={`py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                        duration === d && !showCustomDuration
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {d}m
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowCustomDuration((prev) => !prev)}
                    className={`py-1.5 px-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer truncate ${
                      isCustomDuration || showCustomDuration
                        ? 'bg-[#FF5B1F]/15 text-[#FF7A45] border-[#FF5B1F]/45 font-semibold'
                        : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-white'
                    }`}
                    title="Set a custom focus block duration"
                  >
                    {isCustomDuration ? `Custom (${duration}m)` : 'Custom'}
                  </button>
                </div>

                {(showCustomDuration || isCustomDuration) && (
                  <div className="flex items-center gap-2 pt-0.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setDuration((prev) => clampDuration(prev - 5))}
                      className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-zinc-300 hover:text-white cursor-pointer"
                    >
                      -5m
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      aria-label="Custom focus minutes"
                      value={duration}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        if (!Number.isNaN(parsed)) setDuration(clampDuration(parsed));
                      }}
                      className="w-20 bg-black/40 border border-white/15 focus:border-[#FF5B1F]/60 text-white rounded-xl px-3 py-1.5 text-xs text-center font-semibold tabular-nums outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setDuration((prev) => clampDuration(prev + 5))}
                      className="px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-zinc-300 hover:text-white cursor-pointer"
                    >
                      +5m
                    </button>
                    <span className="text-[11px] font-medium text-zinc-400 tabular-nums">
                      {formatDurationLabel(duration)}
                    </span>
                  </div>
                )}
              </div>

              {/* Priority */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-zinc-400 font-medium">Priority</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {PRIORITY_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPriority(p.id)}
                      className={`py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                        priority === p.id
                          ? p.id === 'high'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                            : p.id === 'medium'
                            ? 'bg-[#FF5B1F]/15 text-[#FF7A45] border-[#FF5B1F]/40'
                            : 'bg-white/[0.12] text-white border-white/25'
                          : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-[11px] text-zinc-400 font-medium">Category</label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {CATEGORY_OPTIONS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                        category === cat.id
                          ? 'bg-white/[0.12] text-white border-white/20'
                          : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {feedback && (
                <div className="p-3 bg-[#FF5B1F]/10 border border-[#FF5B1F]/25 text-[#FF7A45] rounded-2xl text-xs flex items-center gap-2 animate-fadeIn">
                  <Check size={14} className="shrink-0" />
                  <span>{feedback}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3 bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-semibold text-xs tracking-wide rounded-2xl transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)] active:scale-95 mt-2 cursor-pointer"
              >
                <Bell size={14} />
                <span>{isScheduled ? 'Arm Scheduled Alert' : 'Add Objective'}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-2.5 pt-1">
              {activeList.length > 0 ? (
                activeList.map((item) => {
                  if (editingId === item.id) {
                    return (
                      <form
                        key={item.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSaveEdit(item);
                        }}
                        className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/20 space-y-2.5"
                      >
                        <input
                          type="text"
                          required
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full bg-black/50 border border-white/15 focus:border-white/40 text-white rounded-xl px-3 py-2 text-xs outline-none"
                          placeholder="Objective title"
                        />
                        <Time12hPicker value={editTime} onChange={setEditTime} compact />
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              max={240}
                              value={editDuration}
                              onChange={(e) => setEditDuration(clampDuration(parseInt(e.target.value, 10) || 60))}
                              className="w-20 bg-black/50 border border-white/15 focus:border-white/40 text-white rounded-xl px-3 py-1.5 text-xs outline-none tabular-nums"
                              placeholder="Minutes"
                            />
                            <span className="text-[11px] text-zinc-400">{formatDurationLabel(editDuration)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-[11px] font-medium cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1.5 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] flex items-center justify-between gap-3 transition-all"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-semibold text-white truncate">{item.title}</h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-zinc-300 tabular-nums">
                            {formatDurationLabel(item.durationMinutes || 60)}
                          </span>
                          {item.isRepeating && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#FF5B1F]/15 text-[#FF7A45] border border-[#FF5B1F]/30 flex items-center gap-0.5 font-medium">
                              <Repeat size={9} />
                              Daily
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1.5">
                          <span className="text-[#FF7A45] font-medium">{item.timeFormatted}</span>
                          <span className="text-zinc-600">•</span>
                          <span className="capitalize">{item.category || 'Focus'}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {onStartScheduledItem && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onStartScheduledItem(item);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-[#FF5B1F] text-white hover:bg-[#FF7138] text-[11px] font-semibold flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                            title="Start now"
                          >
                            <Play size={10} fill="currentColor" />
                            <span>Focus</span>
                          </button>
                        )}
                        {onUpdateSchedule && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleBeginEdit(item)}
                              className="p-1.5 rounded-xl text-zinc-500 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                              title="Edit objective"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Delete schedule"
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-12 text-center flex flex-col items-center justify-center">
                  <Calendar size={28} className="text-zinc-600 mb-2" />
                  <p className="text-xs text-zinc-300 font-medium">No scheduled tasks yet</p>
                  <p className="text-[11px] text-zinc-500 mt-1 max-w-xs">
                    Use the form to schedule a target, or simply ask Zeincy in chat (e.g. &ldquo;Study at 5pm&rdquo;).
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
