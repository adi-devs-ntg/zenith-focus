import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  Target,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Clock,
  Timer,
  SlidersHorizontal,
  AlertTriangle,
  Bell,
  Bot,
  History,
  Calendar,
  Youtube,
  Play,
  Skull,
  Layers,
  Sun,
  Moon,
} from 'lucide-react';
import { PopupShell, PopupAccent, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';
import { SessionVerdict, Task, ScheduledItem, TimerMode } from '../types';
import { getPendingObjectives } from '../utils/objectives';
import { NewObjectiveModal } from './NewObjectiveModal';
import { CustomTimerModal } from './CustomTimerModal';
import { ModeSelectionModal } from './ModeSelectionModal';
import { InitiateObjectiveModal } from './InitiateObjectiveModal';
import { BlockingOverlay, BlockingType } from './BlockingOverlay';
import { SHARED_DISTRACTION_LIMIT_MINUTES } from '../constants';
import { IdleSessionModal } from './IdleSessionModal';
import { ScheduleAlertModal } from './ScheduleAlertModal';

type LocalPopupId =
  | 'new-objective'
  | 'initiate-objective'
  | 'mode-selection'
  | 'custom-timer'
  | 'block-limit'
  | 'block-hard'
  | 'guardian-interrogation'
  | 'idle-session'
  | 'schedule-alert'
  | 'zeincy-schedule'
  | 'zeincy-history'
  | 'safe-viewer-blocked';

interface PopupCardItem {
  id: string;
  title: string;
  source: string;
  triggerDescription: string;
  accent: 'neon' | 'red' | 'amber' | 'blue' | 'zinc';
  icon: React.ComponentType<{ size?: number; className?: string }>;
  onLaunch: () => void;
}

interface PopupSection {
  number: string;
  title: string;
  subtitle: string;
  items: PopupCardItem[];
}

interface PopupLabViewProps {
  isBlackText?: boolean;
  onToggleTheme?: () => void;
  tasks: Task[];
  onTriggerVerdict: (verdict: SessionVerdict) => void;
  onTriggerPauseChoice: () => void;
  onTriggerCommitmentViolation: () => void;
}

interface StaticPreviewConfig {
  accent: PopupAccent;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  subtitle?: string;
  body: string;
  closeLabel: string;
  centered?: boolean;
  usePrimaryButton?: boolean;
}

const ACCENT_STYLES: Record<PopupCardItem['accent'], { badge: string; button: string; icon: string }> = {
  neon: {
    badge: 'text-[#a3e635] border-[#a3e635]/30 bg-[#a3e635]/10',
    button: 'bg-[#a3e635] text-black hover:bg-[#bbf451]',
    icon: 'text-[#a3e635] bg-[#a3e635]/10 border-[#a3e635]/25',
  },
  red: {
    badge: 'text-red-400 border-red-500/30 bg-red-500/10',
    button: 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-500 hover:text-white',
    icon: 'text-red-400 bg-red-500/10 border-red-500/25',
  },
  amber: {
    badge: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    button: 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500 hover:text-black',
    icon: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
  },
  blue: {
    badge: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
    button: 'bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500 hover:text-black',
    icon: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
  },
  zinc: {
    badge: 'text-zinc-300 border-white/15 bg-white/5',
    button: 'bg-white/10 text-white border border-white/20 hover:bg-white hover:text-black',
    icon: 'text-zinc-200 bg-white/5 border-white/15',
  },
};

const SAMPLE_SCHEDULE_ITEM: ScheduledItem = {
  id: 'preview-schedule-1',
  title: 'Deep Work: System Architecture',
  targetDateTime: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  timeFormatted: '03:00 PM',
  dateFormatted: '2026-12-14',
  category: 'focus',
  priority: 'high',
  durationMinutes: 45,
  createdAt: Date.now(),
};

const STATIC_PREVIEWS: Partial<Record<LocalPopupId, StaticPreviewConfig>> = {
  'zeincy-schedule': {
    accent: 'neon',
    icon: Calendar,
    title: 'Schedule Target',
    subtitle: 'Set timed alerts & routines',
    body: 'Zeincy AI Schedule Target modal.',
    closeLabel: 'Close Preview',
    usePrimaryButton: true,
  },
  'zeincy-history': {
    accent: 'info',
    icon: History,
    title: 'Past Conversations',
    subtitle: 'Switch or start a new thread',
    body: 'Zeincy AI Past Conversations modal.',
    closeLabel: 'Close Preview',
  },
  'safe-viewer-blocked': {
    accent: 'danger',
    icon: AlertTriangle,
    title: 'Content Restricted',
    body: 'Search for productive topics instead.',
    closeLabel: 'Return to Search',
    centered: true,
  },
};

export const PopupLabView: React.FC<PopupLabViewProps> = ({
  isBlackText = false,
  onToggleTheme,
  tasks,
  onTriggerVerdict,
  onTriggerPauseChoice,
  onTriggerCommitmentViolation,
}) => {
  const [activePopup, setActivePopup] = useState<LocalPopupId | null>(null);

  useEffect(() => {
    if (!activePopup) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePopup(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePopup]);

  const sections: PopupSection[] = [
    {
      number: '01',
      title: 'Objective Pop-up',
      subtitle: 'Triggered when creating a new dashboard objective',
      items: [
        {
          id: 'new-objective',
          title: 'New Objective Modal',
          source: 'NewObjectiveModal.tsx',
          triggerDescription: 'Clicking "+ New" on the dashboard objectives panel.',
          accent: 'neon',
          icon: Target,
          onLaunch: () => setActivePopup('new-objective'),
        },
      ],
    },
    {
      number: '02',
      title: 'Focus Session Finished & Verdicts',
      subtitle: 'Triggered when a focus session completes or terminates',
      items: [
        {
          id: 'verdict-verified',
          title: 'Session Verified (VERIFIED)',
          source: 'App.tsx → showVerdictCard',
          triggerDescription: 'Completing a focus session with high integrity.',
          accent: 'neon',
          icon: ShieldCheck,
          onLaunch: () => onTriggerVerdict('VERIFIED'),
        },
        {
          id: 'verdict-partial',
          title: 'Session Partial (PARTIAL)',
          source: 'App.tsx → showVerdictCard',
          triggerDescription: 'Finishing a session with partial focus integrity.',
          accent: 'amber',
          icon: AlertTriangle,
          onLaunch: () => onTriggerVerdict('PARTIAL'),
        },
        {
          id: 'verdict-invalid',
          title: 'Session Failed (INVALID)',
          source: 'App.tsx → showVerdictCard',
          triggerDescription: 'Exiting early or failing session integrity checks.',
          accent: 'red',
          icon: Skull,
          onLaunch: () => onTriggerVerdict('INVALID'),
        },
      ],
    },
    {
      number: '03',
      title: 'Session & Timer Controls',
      subtitle: 'Triggered while starting, pausing, or aborting a focus block',
      items: [
        {
          id: 'pause-choice',
          title: 'Protocol Interruption (Pause)',
          source: 'App.tsx → isPauseChoiceOpen',
          triggerDescription: 'Clicking Pause during an active focus session.',
          accent: 'zinc',
          icon: Clock,
          onLaunch: onTriggerPauseChoice,
        },
        {
          id: 'commitment-violation',
          title: 'Commitment Challenge',
          source: 'App.tsx → showCommitmentViolation',
          triggerDescription: 'Attempting to suspend/abort an active session.',
          accent: 'red',
          icon: ShieldAlert,
          onLaunch: onTriggerCommitmentViolation,
        },
        {
          id: 'initiate-objective',
          title: 'Initiate Objective Selector',
          source: 'InitiateObjectiveModal.tsx',
          triggerDescription: 'Clicking INITIATE on the home timer to pick an objective or run the default timer.',
          accent: 'neon',
          icon: Target,
          onLaunch: () => setActivePopup('initiate-objective'),
        },
        {
          id: 'mode-selection',
          title: 'Mode Selection Modal',
          source: 'ModeSelectionModal.tsx',
          triggerDescription: 'Starting focus from an objective (Pomodoro / Custom / Stretch).',
          accent: 'neon',
          icon: SlidersHorizontal,
          onLaunch: () => setActivePopup('mode-selection'),
        },
        {
          id: 'custom-timer',
          title: 'Set Custom Timer',
          source: 'CustomTimerModal.tsx',
          triggerDescription: 'Selecting custom duration on the main timer.',
          accent: 'zinc',
          icon: Timer,
          onLaunch: () => setActivePopup('custom-timer'),
        },
      ],
    },
    {
      number: '04',
      title: 'Distraction Blocking Overlays',
      subtitle: 'Active hard and quota-exhausted lockouts triggered by Guardian',
      items: [
        {
          id: 'block-limit',
          title: 'Time Limit Exceeded',
          source: 'BlockingOverlay.tsx (LIMIT_REACHED)',
          triggerDescription: 'Running out of daily distraction timer allocation or emergency grant lockout.',
          accent: 'red',
          icon: Lock,
          onLaunch: () => setActivePopup('block-limit'),
        },
        {
          id: 'block-hard',
          title: 'Access Denied (Hard Block)',
          source: 'BlockingOverlay.tsx (HARD)',
          triggerDescription: 'Intercepting permanently blocked adult content.',
          accent: 'red',
          icon: ShieldAlert,
          onLaunch: () => setActivePopup('block-hard'),
        },
      ],
    },
    {
      number: '05',
      title: 'Guardian, Watchdog & Alerts',
      subtitle: 'Triggered by AI intent audits, idle detection, and scheduled alarms',
      items: [
        {
          id: 'guardian-interrogation',
          title: 'Guardian Interrogation Audit',
          source: 'GuardianInterrogationModal.tsx',
          triggerDescription: 'AI intent audit asking why you need access to a distracting app.',
          accent: 'red',
          icon: Bot,
          onLaunch: () => setActivePopup('guardian-interrogation'),
        },
        {
          id: 'idle-session',
          title: 'Idle Session Watchdog',
          source: 'IdleSessionModal.tsx',
          triggerDescription: 'Triggered after sitting idle without an active focus session.',
          accent: 'amber',
          icon: Clock,
          onLaunch: () => setActivePopup('idle-session'),
        },
        {
          id: 'schedule-alert',
          title: 'Schedule Reminder Alert',
          source: 'ScheduleAlertModal.tsx',
          triggerDescription: 'Triggered when a scheduled task or routine alarm fires.',
          accent: 'neon',
          icon: Bell,
          onLaunch: () => setActivePopup('schedule-alert'),
        },
      ],
    },
    {
      number: '06',
      title: 'AI & Safe Viewer',
      subtitle: 'Modals across Zeincy AI and the Safe Study Viewer',
      items: [
        {
          id: 'zeincy-schedule',
          title: 'Zeincy: Schedule Target',
          source: 'ZeincyAssistant.tsx',
          triggerDescription: 'Opening Schedule Target from the Zeincy AI assistant.',
          accent: 'neon',
          icon: Calendar,
          onLaunch: () => setActivePopup('zeincy-schedule'),
        },
        {
          id: 'zeincy-history',
          title: 'Zeincy: Past Conversations',
          source: 'ZeincyAssistant.tsx',
          triggerDescription: 'Opening conversation history in Zeincy AI.',
          accent: 'blue',
          icon: History,
          onLaunch: () => setActivePopup('zeincy-history'),
        },
        {
          id: 'safe-viewer-blocked',
          title: 'Safe Viewer: Restricted Content',
          source: 'SafeViewer.tsx',
          triggerDescription: 'Intercepting restricted content or Shorts inside YouTube Safe Viewer.',
          accent: 'red',
          icon: Youtube,
          onLaunch: () => setActivePopup('safe-viewer-blocked'),
        },
      ],
    },
  ];

  const totalPopups = sections.reduce((sum, s) => sum + s.items.length, 0);

  const renderBlockingPreview = (type: BlockingType) => (
    <BlockingOverlay
      type={type}
      appName="Pinterest"
      winTitle="Pinterest — Feed"
      remainingQuota={type === 'LIMIT_REACHED' ? 0 : SHARED_DISTRACTION_LIMIT_MINUTES - 7}
      appLimit={SHARED_DISTRACTION_LIMIT_MINUTES}
      appUsed={type === 'LIMIT_REACHED' ? SHARED_DISTRACTION_LIMIT_MINUTES : 7}
      isQuotaExhausted={type === 'LIMIT_REACHED'}
      dailyGoalMet={false}
      onClose={() => setActivePopup(null)}
      onIgnore={() => setActivePopup(null)}
      onStartFocus={() => setActivePopup(null)}
      onGrantAccess={() => setActivePopup(null)}
      onNavigateSafeViewer={() => setActivePopup(null)}
    />
  );

  const staticPreview = activePopup ? STATIC_PREVIEWS[activePopup] : undefined;

  return (
    <div className="w-full h-full overflow-y-auto px-6 md:px-10 py-8 pb-20">
      {/* Header */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-white/10">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#a3e635]/15 border border-[#a3e635]/30 flex items-center justify-center text-[#a3e635]">
              <FlaskConical size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className={`text-2xl font-black uppercase tracking-tight ${isBlackText ? 'text-black' : 'text-white'}`}>
                  Pop-up Lab
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest bg-[#a3e635]/15 text-[#a3e635] border border-[#a3e635]/30">
                  {totalPopups} Pop-ups
                </span>
              </div>
              <p className={`text-xs font-mono mt-0.5 ${isBlackText ? 'text-zinc-600' : 'text-zinc-400'}`}>
                Active pop-ups, overlays, and modals used in the app — click any card to preview &amp; align themes. Press ESC to close.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="px-3 py-1.5 rounded-xl popup-surface popup-surface-hover text-[10px] font-mono font-bold uppercase tracking-widest flex items-center gap-1.5 transition-all cursor-pointer"
                title="Switch Dark / Light Theme"
              >
                {isBlackText ? <Sun size={13} className="text-amber-500" /> : <Moon size={13} className="text-[#a3e635]" />}
                <span>{isBlackText ? 'Light Theme' : 'Dark Theme'}</span>
              </button>
            )}
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              <Layers size={14} className="text-[#a3e635]" />
              <span>{sections.length} Sections</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sections */}
      <div className="max-w-6xl mx-auto flex flex-col gap-10">
        {sections.map((section) => (
          <section key={section.number} className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono font-black px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[#a3e635]">
                  {section.number}
                </span>
                <div>
                  <h2 className={`text-sm font-black uppercase tracking-wider ${isBlackText ? 'text-black' : 'text-white'}`}>
                    {section.title}
                  </h2>
                  <p className={`text-[11px] font-mono ${isBlackText ? 'text-zinc-600' : 'text-zinc-400'}`}>
                    {section.subtitle}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                {section.items.length} {section.items.length === 1 ? 'pop-up' : 'pop-ups'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {section.items.map((item) => {
                const style = ACCENT_STYLES[item.accent];
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="group rounded-2xl border border-white/10 bg-zinc-950/75 backdrop-blur-xl p-5 flex flex-col justify-between gap-4 hover:border-white/25 transition-all shadow-lg"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${style.icon}`}>
                          <Icon size={17} />
                        </div>
                        <span className={`px-2 py-0.5 rounded-md border text-[9px] font-mono uppercase tracking-wider truncate max-w-[180px] ${style.badge}`}>
                          {item.source}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-white tracking-tight">{item.title}</h3>
                        <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                          {item.triggerDescription}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={item.onLaunch}
                      className={`w-full py-2.5 px-4 rounded-xl text-[11px] font-black uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all cursor-pointer ${style.button}`}
                    >
                      <Play size={12} fill="currentColor" />
                      Launch Pop-up
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Active Local Pop-up Previews */}
      <NewObjectiveModal
        isOpen={activePopup === 'new-objective'}
        onClose={() => setActivePopup(null)}
        onAddTask={() => setActivePopup(null)}
      />

      <InitiateObjectiveModal
        isOpen={activePopup === 'initiate-objective'}
        onClose={() => setActivePopup(null)}
        objectives={getPendingObjectives(tasks)}
        currentMode={TimerMode.POMODORO}
        currentTimeLeft={25 * 60}
        onSelectObjective={() => setActivePopup('mode-selection')}
        onStartDefaultTimer={() => setActivePopup(null)}
      />

      <ModeSelectionModal
        isOpen={activePopup === 'mode-selection'}
        onClose={() => setActivePopup(null)}
        onConfirm={() => setActivePopup(null)}
        taskTitle="System Architecture Review"
        defaultDuration={45}
      />

      <CustomTimerModal
        isOpen={activePopup === 'custom-timer'}
        onClose={() => setActivePopup(null)}
        onSetTime={() => setActivePopup(null)}
        initialSeconds={25 * 60}
      />

      {activePopup === 'block-limit' && renderBlockingPreview('LIMIT_REACHED')}
      {activePopup === 'block-hard' && renderBlockingPreview('HARD')}
      {activePopup === 'guardian-interrogation' && renderBlockingPreview('INTERROGATION')}

      <IdleSessionModal
        isOpen={activePopup === 'idle-session'}
        idleMinutes={12}
        pendingTasks={tasks}
        isBlackText={isBlackText}
        onStartSession={() => setActivePopup(null)}
        onDismiss={() => setActivePopup(null)}
        onOpenCustomTimer={() => setActivePopup('custom-timer')}
      />

      <ScheduleAlertModal
        item={activePopup === 'schedule-alert' ? SAMPLE_SCHEDULE_ITEM : null}
        onStartNow={() => setActivePopup(null)}
        onDismiss={() => setActivePopup(null)}
      />

      {staticPreview && (
        <PopupShell
          size={staticPreview.centered ? 'sm' : 'md'}
          accent={staticPreview.accent}
          zIndexClass="z-50"
          onClose={() => setActivePopup(null)}
          showCloseButton={!staticPreview.centered}
        >
          {staticPreview.centered ? (
            <div className="flex flex-col items-center text-center">
              <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center mb-4 ${POPUP_BADGE_CLASSES[staticPreview.accent]}`}>
                <staticPreview.icon size={26} />
              </div>
              <h3 className="text-base font-black popup-title uppercase tracking-tight mb-1">
                {staticPreview.title}
              </h3>
              <p className="text-xs popup-muted font-mono mb-6">
                {staticPreview.body}
              </p>
              <button
                onClick={() => setActivePopup(null)}
                className="w-full py-3 rounded-2xl popup-surface popup-surface-hover text-xs font-bold uppercase tracking-wider"
              >
                {staticPreview.closeLabel}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 pb-4 border-b border-white/10 pr-8">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${POPUP_BADGE_CLASSES[staticPreview.accent]}`}>
                  <staticPreview.icon size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold popup-title tracking-tight">{staticPreview.title}</h3>
                  {staticPreview.subtitle && (
                    <p className="text-[11px] popup-muted">{staticPreview.subtitle}</p>
                  )}
                </div>
              </div>
              <div className="py-6 text-center text-xs popup-muted font-mono">
                {staticPreview.body}
              </div>
              <button
                onClick={() => setActivePopup(null)}
                className={`w-full py-3 rounded-2xl text-xs uppercase tracking-wider ${
                  staticPreview.usePrimaryButton
                    ? `font-black ${POPUP_PRIMARY_BTN_CLASSES[staticPreview.accent]}`
                    : 'popup-surface popup-surface-hover font-bold'
                }`}
              >
                {staticPreview.closeLabel}
              </button>
            </>
          )}
        </PopupShell>
      )}
    </div>
  );
};
