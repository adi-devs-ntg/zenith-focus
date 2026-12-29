import React from 'react';
import { Minus, Plus } from 'lucide-react';

export interface Time12h {
  hour12: number; // 1-12
  minute: number; // 0-59
  meridiem: 'AM' | 'PM';
}

export const TIME_PRESETS: { label: string; mins?: number; fixed?: string }[] = [
  { label: '+15m', mins: 15 },
  { label: '+30m', mins: 30 },
  { label: '+1h', mins: 60 },
  { label: 'Morning 9 AM', fixed: '09:00' },
  { label: 'Evening 6 PM', fixed: '18:00' },
];

export const to24h = ({ hour12, minute, meridiem }: Time12h): string => {
  const clampedH = Math.max(1, Math.min(12, Math.round(hour12) || 12));
  const clampedM = Math.max(0, Math.min(59, Math.round(minute) || 0));
  let h24 = clampedH % 12;
  if (meridiem === 'PM') h24 += 12;
  return `${h24.toString().padStart(2, '0')}:${clampedM.toString().padStart(2, '0')}`;
};

export const from24h = (hhmm: string): Time12h => {
  const [hStr, mStr] = (hhmm || '09:00').split(':');
  const h24 = Math.max(0, Math.min(23, parseInt(hStr, 10) || 0));
  const minute = Math.max(0, Math.min(59, parseInt(mStr, 10) || 0));
  return {
    hour12: h24 % 12 || 12,
    minute,
    meridiem: h24 >= 12 ? 'PM' : 'AM',
  };
};

export const format12h = (hhmm: string): string => {
  const { hour12, minute, meridiem } = from24h(hhmm);
  return `${hour12}:${minute.toString().padStart(2, '0')} ${meridiem}`;
};

/** Compact planner format: "13:00" -> "1pm", "06:30" -> "6:30am". */
export const formatCompact12h = (hhmm: string): string => {
  const { hour12, minute, meridiem } = from24h(hhmm);
  const mer = meridiem.toLowerCase();
  return minute === 0 ? `${hour12}${mer}` : `${hour12}:${minute.toString().padStart(2, '0')}${mer}`;
};

export const formatTimePreview = (hhmm: string, isRepeating: boolean, nowMs: number = Date.now()): string => {
  const display = format12h(hhmm);
  if (isRepeating) return `Repeats daily at ${display}`;

  const now = new Date(nowMs);
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10) || 0);
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  const diffMins = Math.round((target.getTime() - now.getTime()) / 60000);
  if (diffMins < 0) return `Tomorrow at ${display}`;
  if (diffMins === 0) return `Starts at ${display} (now)`;
  if (diffMins < 60) return `Starts at ${display} (in ${diffMins} min${diffMins === 1 ? '' : 's'})`;
  const hrs = Math.floor(diffMins / 60);
  const rem = diffMins % 60;
  const rel = rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  return `Starts at ${display} (in ${rel})`;
};

export interface Time12hPickerProps {
  value: string; // HH:mm
  onChange: (hhmm: string) => void;
  compact?: boolean;
  isLight?: boolean;
  showPresets?: boolean;
  showPreview?: boolean;
  isRepeating?: boolean;
}

export const Time12hPicker: React.FC<Time12hPickerProps> = ({
  value,
  onChange,
  compact = false,
  isLight = false,
  showPresets = false,
  showPreview = false,
  isRepeating = false,
}) => {
  const { hour12, minute, meridiem } = from24h(value);

  const update = (next: Partial<Time12h>) => {
    onChange(to24h({ hour12, minute, meridiem, ...next }));
  };

  const stepHour = (delta: number) => {
    update({ hour12: ((hour12 - 1 + delta + 12) % 12) + 1 });
  };

  const stepMinute = (delta: number) => {
    update({ minute: (minute + delta + 60) % 60 });
  };

  const padBtn = compact ? 'p-1.5 rounded-lg' : 'p-2 rounded-xl';
  const numCls = compact ? 'w-10 text-xs py-1' : 'w-12 text-sm py-1.5';
  const boxCls = isLight
    ? 'bg-black/[0.04] border-black/10'
    : 'bg-black/40 border-white/10';
  const btnCls = isLight
    ? 'hover:bg-black/[0.08] text-zinc-500 hover:text-zinc-900'
    : 'hover:bg-white/10 text-zinc-400 hover:text-white';
  const inputTextCls = isLight ? 'text-zinc-900' : 'text-white';
  const presetCls = isLight
    ? 'bg-black/[0.04] hover:bg-black/[0.08] text-zinc-600 hover:text-zinc-900 border-black/10'
    : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white border-white/[0.06]';

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        {/* Hour (1-12) */}
        <div className={`flex items-center gap-1 border rounded-2xl p-1 ${boxCls}`}>
          <button
            type="button"
            onClick={() => stepHour(-1)}
            aria-label="Decrease hour"
            className={`${padBtn} transition-colors cursor-pointer ${btnCls}`}
          >
            <Minus size={12} />
          </button>
          <input
            type="number"
            min={1}
            max={12}
            aria-label="Hour"
            value={hour12}
            onChange={(e) => {
              const parsed = parseInt(e.target.value, 10);
              if (!Number.isNaN(parsed)) update({ hour12: Math.max(1, Math.min(12, parsed)) });
            }}
            className={`${numCls} bg-transparent text-center font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${inputTextCls}`}
          />
          <button
            type="button"
            onClick={() => stepHour(1)}
            aria-label="Increase hour"
            className={`${padBtn} transition-colors cursor-pointer ${btnCls}`}
          >
            <Plus size={12} />
          </button>
        </div>

        <span className="text-zinc-500 font-bold text-sm">:</span>

        {/* Minute (00-59) */}
        <div className={`flex items-center gap-1 border rounded-2xl p-1 ${boxCls}`}>
          <button
            type="button"
            onClick={() => stepMinute(-5)}
            aria-label="Decrease minute by 5"
            className={`${padBtn} transition-colors cursor-pointer ${btnCls}`}
          >
            <Minus size={12} />
          </button>
          <input
            type="number"
            min={0}
            max={59}
            aria-label="Minute"
            value={minute.toString().padStart(2, '0')}
            onChange={(e) => {
              const parsed = parseInt(e.target.value, 10);
              if (!Number.isNaN(parsed)) update({ minute: Math.max(0, Math.min(59, parsed)) });
            }}
            className={`${numCls} bg-transparent text-center font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${inputTextCls}`}
          />
          <button
            type="button"
            onClick={() => stepMinute(5)}
            aria-label="Increase minute by 5"
            className={`${padBtn} transition-colors cursor-pointer ${btnCls}`}
          >
            <Plus size={12} />
          </button>
        </div>

        {/* AM / PM toggle */}
        <div className={`flex items-center border rounded-2xl p-1 gap-1 ${boxCls}`}>
          {(['AM', 'PM'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => update({ meridiem: m })}
              className={`px-2.5 ${compact ? 'py-1 text-[11px]' : 'py-1.5 text-xs'} rounded-xl font-semibold transition-all cursor-pointer ${
                meridiem === m
                  ? 'bg-[#FF5B1F] text-white shadow-[0_0_12px_rgba(255,91,31,0.35)]'
                  : isLight
                  ? 'text-zinc-500 hover:text-zinc-900'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {showPreview && (
        <p className={`text-[11px] font-medium tabular-nums ${isLight ? 'text-[#E0480D]' : 'text-[#FF7A45]'}`}>
          {formatTimePreview(value, isRepeating)}
        </p>
      )}

      {showPresets && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {TIME_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                if (preset.fixed) {
                  onChange(preset.fixed);
                } else if (preset.mins) {
                  const d = new Date(Date.now() + preset.mins * 60 * 1000);
                  onChange(
                    `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
                  );
                }
              }}
              className={`px-2.5 py-1 rounded-xl text-[10px] whitespace-nowrap border transition-colors cursor-pointer ${presetCls}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
