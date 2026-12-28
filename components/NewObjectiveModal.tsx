import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Bell, Zap, Repeat, X } from 'lucide-react';
import { Task } from '../types';
import { usePopupSpeech } from '../hooks/usePopupSpeech';

interface NewObjectiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddTask: (task: Omit<Task, 'id' | 'totalTimeSpent' | 'completed'>) => void;
}

const getDefaultScheduledTime = () => {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const getDefaultScheduledDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = (now.getMonth() + 1).toString().padStart(2, '0');
  const d = now.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const TIME_PRESETS = [
  { label: '+15m', mins: 15 },
  { label: '+30m', mins: 30 },
  { label: '+1h', mins: 60 },
  { label: 'Morning (09:00)', fixed: '09:00' },
  { label: 'Evening (18:00)', fixed: '18:00' },
];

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

export const NewObjectiveModal: React.FC<NewObjectiveModalProps> = ({
  isOpen,
  onClose,
  onAddTask,
}) => {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [isRepeating, setIsRepeating] = useState(false);
  const [duration, setDuration] = useState(60);
  const [category, setCategory] = useState<'focus' | 'work' | 'study' | 'habit' | 'break'>('focus');
  const [isScheduled, setIsScheduled] = useState(true);
  const [scheduledTime, setScheduledTime] = useState(getDefaultScheduledTime);
  usePopupSpeech('Create a new focus objective.', isOpen, 'new-obj');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    let formattedTime = '';
    if (isScheduled && scheduledTime) {
      const [hStr, mStr] = scheduledTime.split(':');
      const h = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      const meridiem = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 || 12;
      formattedTime = `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${meridiem}`;
    }

    onAddTask({
      title: trimmed,
      isRepeating,
      priority,
      color: '#FF5B1F',
      defaultDuration: duration,
      category: 'objective',
      scheduledTime: isScheduled ? scheduledTime : undefined,
      scheduledDate: isScheduled ? getDefaultScheduledDate() : undefined,
      scheduledAlertEnabled: isScheduled,
      ...(isScheduled ? { scheduledTimeFormatted: formattedTime } : {}),
    } as Omit<Task, 'id' | 'totalTimeSpent' | 'completed'>);

    setTitle('');
    setPriority('medium');
    setIsRepeating(false);
    setDuration(60);
    setCategory('focus');
    setIsScheduled(true);
    setScheduledTime(getDefaultScheduledTime());
    onClose();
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
            className="p-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-4 overflow-y-auto custom-scrollbar pr-1">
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

          {/* Target Time with Toggle Beside Label */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <label className="text-[11px] text-zinc-400 font-medium">Target Time</label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isScheduled}
                  onClick={() => setIsScheduled((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors cursor-pointer ${
                    isScheduled
                      ? 'bg-[#FF5B1F] border-[#FF5B1F]'
                      : 'bg-white/[0.08] border-white/15'
                  }`}
                  title={isScheduled ? 'Disable scheduled alert' : 'Enable scheduled alert'}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-black transition-transform ${
                      isScheduled ? 'translate-x-4' : 'translate-x-0.5 bg-zinc-400'
                    }`}
                  />
                </button>
              </div>
              <span className="text-[10px] text-zinc-500">
                {isScheduled ? '24h / local time' : 'Alert off'}
              </span>
            </div>

            {isScheduled && (
              <>
                <input
                  type="time"
                  required={isScheduled}
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full bg-black/40 border border-white/10 focus:border-white/30 text-white rounded-2xl px-3.5 py-2.5 text-xs outline-none transition-all font-sans"
                />
                <div className="flex items-center gap-1.5 pt-1 overflow-x-auto no-scrollbar">
                  {TIME_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        if (preset.fixed) {
                          setScheduledTime(preset.fixed);
                        } else if (preset.mins) {
                          const d = new Date(Date.now() + preset.mins * 60 * 1000);
                          setScheduledTime(
                            `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
                          );
                        }
                      }}
                      className="px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[10px] text-zinc-400 hover:text-white whitespace-nowrap border border-white/[0.06] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Focus Block Length */}
          <div className="space-y-1.5">
            <label className="text-[11px] text-zinc-400 font-medium">Focus Block Length</label>
            <div className="grid grid-cols-5 gap-1.5">
              {DURATION_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDuration(d)}
                  className={`py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                    duration === d
                      ? 'bg-white text-black border-white font-semibold'
                      : 'bg-black/30 border-white/[0.06] text-zinc-400 hover:text-white'
                  }`}
                >
                  {d}m
                </button>
              ))}
            </div>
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

          {/* Submit Button */}
          <button
            type="submit"
            className="w-full py-3 bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-semibold text-xs tracking-wide rounded-2xl transition-all flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)] active:scale-95 mt-2 cursor-pointer"
          >
            <Bell size={14} />
            <span>{isScheduled ? 'Arm Scheduled Alert' : 'Add Objective'}</span>
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
};
