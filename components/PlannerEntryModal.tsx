import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, ListTodo, Minus, Plus, Repeat, Target, X } from 'lucide-react';
import { Time12hPicker } from './Time12hPicker';
import { formatDurationLabel } from './NewObjectiveModal';

export type PlannerEntryMode = 'plan' | 'protocol';

export interface PlannerEntrySubmitPayload {
  mode: PlannerEntryMode;
  title: string;
  isRepeating: boolean;
  hasTime: boolean;
  time24: string; // HH:mm
  isObjective: boolean;
  duration: number;
  priority: 'low' | 'medium' | 'high';
}

interface PlannerEntryModalProps {
  isOpen: boolean;
  mode: PlannerEntryMode;
  isLight?: boolean;
  onClose: () => void;
  onSubmit: (payload: PlannerEntrySubmitPayload) => void;
}

const DURATION_OPTIONS = [15, 25, 45, 60, 90];
const PRIORITY_OPTIONS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
] as const;

const getDefaultTime24 = (): string => {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const clampDuration = (val: number): number => Math.max(1, Math.min(240, Math.round(val) || 1));

export const PlannerEntryModal: React.FC<PlannerEntryModalProps> = ({
  isOpen,
  mode,
  isLight = false,
  onClose,
  onSubmit,
}) => {
  const isPlan = mode === 'plan';
  const inputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [isRepeating, setIsRepeating] = useState(false);
  const [hasTime, setHasTime] = useState(isPlan);
  const [time24, setTime24] = useState(getDefaultTime24);
  const [isObjective, setIsObjective] = useState(false);
  const [duration, setDuration] = useState(45);
  const [showCustomDuration, setShowCustomDuration] = useState(false);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');

  useEffect(() => {
    if (!isOpen) return;
    setTitle('');
    setIsRepeating(false);
    setHasTime(isPlan);
    setTime24(getDefaultTime24());
    setIsObjective(false);
    setDuration(45);
    setShowCustomDuration(false);
    setPriority('medium');
    const id = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(id);
  }, [isOpen, isPlan]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmed = title.trim();
  const canSubmit = trimmed.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      mode,
      title: trimmed,
      isRepeating,
      hasTime: isPlan ? true : hasTime,
      time24,
      isObjective,
      duration: clampDuration(duration),
      priority,
    });
    onClose();
  };

  const panelCls = isLight
    ? 'bg-[#FAF6F1] border-black/10 text-zinc-900 shadow-[0_24px_80px_rgba(15,12,10,0.22)]'
    : 'bg-[#14110F] border-white/10 text-white shadow-[0_24px_80px_rgba(0,0,0,0.75)]';
  const dividerCls = isLight ? 'border-black/10' : 'border-white/10';
  const labelCls = isLight ? 'text-zinc-600' : 'text-zinc-400';
  const hintCls = isLight ? 'text-zinc-500' : 'text-zinc-500';
  const inputCls = isLight
    ? 'bg-white border-black/12 focus:border-[#FF5B1F]/70 text-zinc-900 placeholder:text-zinc-400'
    : 'bg-black/40 border-white/10 focus:border-[#FF5B1F]/60 text-white placeholder:text-zinc-500';
  const segWrapCls = isLight
    ? 'bg-black/[0.04] border-black/10'
    : 'bg-black/40 border-white/10';
  const chipInactiveCls = isLight
    ? 'bg-black/[0.03] border-black/10 text-zinc-600 hover:bg-black/[0.07] hover:text-zinc-900'
    : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:bg-white/[0.07] hover:text-white';
  const toggleOffCls = isLight ? 'bg-black/15' : 'bg-white/15';
  const isCustomDuration = !DURATION_OPTIONS.includes(duration);

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[440px] max-h-[90vh] overflow-y-auto no-scrollbar rounded-3xl border p-5 sm:p-6 space-y-5 relative ${panelCls}`}
      >
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#FF5B1F]" />

        {/* Header */}
        <div className={`flex items-center justify-between gap-3 pb-3 border-b ${dividerCls}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#FF5B1F]/15 border border-[#FF5B1F]/30 text-[#FF5B1F] flex items-center justify-center shrink-0">
              {isPlan ? <Clock size={16} /> : <ListTodo size={16} />}
            </span>
            <h2 className="text-base font-bold tracking-tight truncate">
              {isPlan ? 'Add Plan Block' : 'Add Protocol'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
              isLight ? 'hover:bg-black/[0.06] text-zinc-500' : 'hover:bg-white/10 text-zinc-400'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Name */}
        <div className="space-y-1.5">
          <label className={`text-[11px] font-medium ${labelCls}`}>
            {isPlan ? 'Block Name' : 'Protocol Name'}
          </label>
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isPlan ? 'e.g., Lunch with Sam' : 'e.g., Read 20 pages'}
            className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors ${inputCls}`}
          />
        </div>

        {/* Frequency */}
        <div className="space-y-1.5">
          <label className={`text-[11px] font-medium ${labelCls}`}>Frequency</label>
          <div className={`grid grid-cols-2 gap-1 p-1 rounded-2xl border ${segWrapCls}`}>
            <button
              type="button"
              onClick={() => setIsRepeating(false)}
              className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                !isRepeating
                  ? 'bg-[#FF5B1F] text-white shadow-[0_0_12px_rgba(255,91,31,0.3)]'
                  : isLight
                  ? 'text-zinc-600 hover:text-zinc-900'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Today Only
            </button>
            <button
              type="button"
              onClick={() => setIsRepeating(true)}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isRepeating
                  ? 'bg-[#FF5B1F] text-white shadow-[0_0_12px_rgba(255,91,31,0.3)]'
                  : isLight
                  ? 'text-zinc-600 hover:text-zinc-900'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Repeat size={12} />
              <span>Daily Repetitive</span>
            </button>
          </div>
        </div>

        {/* Target Time */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className={`text-[11px] font-medium flex items-center gap-1.5 ${labelCls}`}>
              <Clock size={12} className="text-[#FF5B1F]" />
              <span>Target Time</span>
            </label>
            {!isPlan && (
              <button
                type="button"
                role="switch"
                aria-checked={hasTime}
                onClick={() => setHasTime((prev) => !prev)}
                className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${
                  hasTime ? 'bg-[#FF5B1F]' : toggleOffCls
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                    hasTime ? 'left-[18px]' : 'left-0.5'
                  }`}
                />
              </button>
            )}
          </div>

          {isPlan || hasTime ? (
            <Time12hPicker
              value={time24}
              onChange={setTime24}
              isLight={isLight}
              showPresets
              showPreview
              isRepeating={isRepeating}
            />
          ) : (
            <p className={`text-[11px] ${hintCls}`}>No specific time — e.g., Drink 4L water</p>
          )}
        </div>

        {/* Mark as Objective */}
        <div className={`rounded-2xl border p-3.5 space-y-3 ${isObjective ? 'border-[#FF5B1F]/40 bg-[#FF5B1F]/[0.06]' : `${dividerCls} ${isLight ? 'bg-black/[0.02]' : 'bg-white/[0.02]'}`}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Target size={15} className={`mt-0.5 shrink-0 ${isObjective ? 'text-[#FF5B1F]' : hintCls}`} />
              <div className="min-w-0">
                <div className="text-xs font-semibold">Mark as Objective</div>
                <p className={`text-[11px] ${hintCls}`}>
                  Shows in Objectives console &amp; counts toward Focus
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isObjective}
              aria-label="Mark as Objective"
              onClick={() => setIsObjective((prev) => !prev)}
              className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                isObjective ? 'bg-[#FF5B1F]' : toggleOffCls
              }`}
            >
              <span
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                  isObjective ? 'left-[18px]' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {isObjective && (
            <div className={`space-y-3 pt-3 border-t ${dividerCls}`}>
              {/* Focus Block Length */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className={`text-[11px] font-medium ${labelCls}`}>Focus Block Length</label>
                  <span className="text-[11px] font-semibold text-[#FF5B1F] tabular-nums">
                    {formatDurationLabel(duration)}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDuration(d);
                        setShowCustomDuration(false);
                      }}
                      className={`py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer tabular-nums ${
                        duration === d && !showCustomDuration
                          ? 'bg-[#FF5B1F] border-[#FF5B1F] text-white'
                          : chipInactiveCls
                      }`}
                    >
                      {d}m
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowCustomDuration((prev) => !prev)}
                    className={`py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                      showCustomDuration || isCustomDuration
                        ? 'bg-[#FF5B1F] border-[#FF5B1F] text-white'
                        : chipInactiveCls
                    }`}
                  >
                    {isCustomDuration ? `${duration}m` : 'Custom'}
                  </button>
                </div>

                {showCustomDuration && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDuration((prev) => clampDuration(prev - 5))}
                      aria-label="Decrease minutes by 5"
                      className={`p-1.5 rounded-lg border cursor-pointer ${chipInactiveCls}`}
                    >
                      <Minus size={12} />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={duration}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        if (!Number.isNaN(parsed)) setDuration(clampDuration(parsed));
                      }}
                      className={`w-20 rounded-xl border px-2.5 py-1 text-center text-xs font-semibold tabular-nums outline-none ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() => setDuration((prev) => clampDuration(prev + 5))}
                      aria-label="Increase minutes by 5"
                      className={`p-1.5 rounded-lg border cursor-pointer ${chipInactiveCls}`}
                    >
                      <Plus size={12} />
                    </button>
                    <span className={`text-[11px] tabular-nums ${hintCls}`}>
                      {formatDurationLabel(duration)}
                    </span>
                  </div>
                )}
              </div>

              {/* Priority */}
              <div className="space-y-1.5">
                <label className={`text-[11px] font-medium ${labelCls}`}>Priority</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {PRIORITY_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPriority(p.id)}
                      className={`py-1.5 rounded-xl text-[11px] font-semibold border transition-all cursor-pointer ${
                        priority === p.id
                          ? 'bg-[#FF5B1F] border-[#FF5B1F] text-white'
                          : chipInactiveCls
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              isLight ? 'text-zinc-600 hover:bg-black/[0.06]' : 'text-zinc-400 hover:bg-white/10'
            }`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            style={{ color: '#ffffff' }}
            className={`px-5 py-2.5 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-xs font-bold transition-all shadow-[0_0_18px_rgba(255,91,31,0.35)] ${
              canSubmit ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'
            }`}
          >
            {isPlan ? 'Add to Plan' : 'Add Protocol'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
