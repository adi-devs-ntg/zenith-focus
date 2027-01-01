import React, { useState, useEffect, useRef } from 'react';
import {
    Shield, ShieldBan, TrendingUp, Save, Plus, X, ArrowRight,
    Bot, Key, Volume2, VolumeX, ShieldAlert, Check,
    Maximize2, Type, Layout, Zap, RefreshCw, Image, Upload, RotateCcw, Sparkles, Clock, Settings2, Download, LogOut, Target
} from 'lucide-react';
import { PopupShell } from './PopupShell';
import type { AppUpdaterState } from '../hooks/useAppUpdater';
import { UserStats, BlockedApp } from '../types';
import { saveStats, mergeUserStats, readSharedDistractionPool, mergeSharedDistractionPool } from '../utils/storage';
import { SHARED_DISTRACTION_LIMIT_MINUTES } from '../constants';
import { GROWTH_RATES, formatGoalDuration } from '../utils/growth';
import {
    getGeminiApiKey,
    setGeminiApiKey,
    getAvailableVoices,
    getSelectedVoiceId,
    setSelectedVoiceId,
    isZeincyVoiceEnabled,
    setZeincyVoiceEnabled,
    ZEINCY_VOICE_STORAGE_KEY,
    ZEINCY_VOICE_ENABLED_KEY,
    getYouTubeUsualOverrides,
    mergeYouTubeUsualOverrides,
    speakZeincy,
} from '../utils/gemini';
import { useCapabilities } from '../hooks/useCapabilities';
import { SectionHeader } from './SectionHeader';
import minimalBg from '../public/minimal-bg.png';
import { getGlassStyles } from '../utils/glass';
import { TIMER_FONT_MAP, TimerFontStyle } from './FocusCore';
import { ACCENT_THEMES, AccentThemeId } from '../utils/theme';

interface SettingsViewProps {
    isVisionEnabled: boolean;
    setIsVisionEnabled: (val: boolean) => void;
    isGoalWidgetOpen: boolean;
    onToggleGoalWidget: () => void;
    isObjectiveWidgetOpen: boolean;
    onToggleObjectiveWidget: () => void;
    isHabitWidgetOpen: boolean;
    onToggleHabitWidget: () => void;
    stats: UserStats;
    onUpdateStats: (newStats: UserStats) => void;
    blockedApps: BlockedApp[];
    onUpdateBlockedApps: (apps: BlockedApp[]) => void;
    textSize: 'normal' | 'large' | 'xl';
    onTextSizeChange: (size: 'normal' | 'large' | 'xl') => void;
    timerSize?: 'normal' | 'large' | 'xl' | 'huge';
    onTimerSizeChange?: (size: 'normal' | 'large' | 'xl' | 'huge') => void;
    timerFont?: TimerFontStyle;
    onTimerFontChange?: (font: TimerFontStyle) => void;
    customBackground?: string | null;
    onUpdateCustomBackground?: (bg: string | null) => void;
    bgOpacity?: number;
    onUpdateBgOpacity?: (opacity: number) => void;
    bgScope?: 'minimal' | 'all';
    onUpdateBgScope?: (scope: 'minimal' | 'all') => void;
    isSidebarGlass?: boolean;
    onToggleSidebarGlass?: () => void;
    isWidgetGlass?: boolean;
    onToggleWidgetGlass?: () => void;
    glassLevel?: number;
    onGlassLevelChange?: (level: number) => void;
    textColorMode?: 'white' | 'black';
    onSetTextColorMode?: (mode: 'white' | 'black') => void;
    accentTheme?: AccentThemeId;
    onAccentThemeChange?: (theme: AccentThemeId) => void;
    isLiteMode?: boolean;
    autoLiteDetected?: boolean;
    onToggleLiteMode?: () => void;
    updater?: AppUpdaterState;
    onSignOut?: () => void;
    onReconfigureLifeWheel?: () => void;
    currentUserEmail?: string;
    shortContentBlockerEnabled?: boolean;
    onSetShortContentBlockerEnabled?: (enabled: boolean) => void;
}

type SettingsTab = 'appearance' | 'focus' | 'guardian' | 'system';

const LIMIT_OPTIONS = [1, 2, 5, 10, 15, 30, 45, 60, 90, 120];

const ToggleSwitch: React.FC<{ checked: boolean; onToggle?: () => void; ariaLabel: string }> = ({
    checked,
    onToggle,
    ariaLabel
}) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        onClick={onToggle}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus:outline-none ${
            checked
                ? 'bg-[#FF5B1F] border-[#FF5B1F] shadow-[0_0_12px_rgba(255,91,31,0.35)]'
                : 'bg-zinc-500/25 border-zinc-500/30'
        }`}
    >
        <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                checked ? 'translate-x-5' : 'translate-x-0.5'
            } mt-[1px]`}
        />
    </button>
);

const SettingsCard: React.FC<{
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    isLight: boolean;
    children: React.ReactNode;
}> = ({ title, subtitle, icon, isLight, children }) => (
    <section
        className="glass-panel rounded-2xl border p-5 sm:p-6 space-y-5 transition-colors duration-200"
    >
        <div className={`flex items-center gap-3 pb-3.5 border-b ${isLight ? 'border-black/[0.07]' : 'border-white/[0.08]'}`}>
            <div className={`p-2 rounded-xl border ${isLight ? 'bg-black/[0.04] border-black/[0.08] text-[#FF5B1F]' : 'bg-white/[0.05] border-white/[0.08] text-[#FF7A45]'}`}>
                {icon}
            </div>
            <div>
                <h3 className={`font-heading text-[22px] leading-none uppercase tracking-[0.06em] ${isLight ? 'text-zinc-900' : 'text-white'}`}>
                    {title}
                </h3>
                <p className={`font-content text-xs mt-1 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                    {subtitle}
                </p>
            </div>
        </div>
        {children}
    </section>
);

const SettingsRow: React.FC<{
    label: string;
    description?: string;
    icon?: React.ReactNode;
    isLight: boolean;
    vertical?: boolean;
    children: React.ReactNode;
}> = ({ label, description, icon, isLight, vertical = false, children }) => (
    <div
        className={`p-4 rounded-xl border flex ${
            vertical ? 'flex-col gap-3' : 'flex-col sm:flex-row sm:items-center justify-between gap-3'
        } ${
            isLight
                ? 'bg-black/[0.025] border-black/[0.07]'
                : 'bg-white/[0.025] border-white/[0.07]'
        }`}
    >
        <div className="flex items-center gap-3 min-w-0">
            {icon && (
                <div className={`p-2 rounded-lg border shrink-0 ${isLight ? 'bg-white border-black/[0.08] text-zinc-700' : 'bg-white/[0.04] border-white/[0.08] text-zinc-300'}`}>
                    {icon}
                </div>
            )}
            <div className="min-w-0 font-content">
                <div className={`text-xs font-semibold ${isLight ? 'text-zinc-900' : 'text-zinc-100'}`}>
                    {label}
                </div>
                {description && (
                    <div className={`text-[11px] mt-0.5 ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
                        {description}
                    </div>
                )}
            </div>
        </div>
        <div className="shrink-0">{children}</div>
    </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
    isVisionEnabled,
    setIsVisionEnabled,
    isGoalWidgetOpen,
    onToggleGoalWidget,
    isHabitWidgetOpen,
    onToggleHabitWidget,
    stats,
    onUpdateStats,
    blockedApps,
    onUpdateBlockedApps,
    textSize,
    onTextSizeChange,
    timerSize = 'normal',
    onTimerSizeChange,
    timerFont = 'architectural',
    onTimerFontChange,
    customBackground,
    onUpdateCustomBackground,
    bgOpacity,
    onUpdateBgOpacity,
    bgScope = 'all',
    onUpdateBgScope,
    isSidebarGlass = true,
    onToggleSidebarGlass,
    glassLevel = 5,
    onGlassLevelChange,
    textColorMode = 'white',
    onSetTextColorMode,
    accentTheme = 'orange',
    onAccentThemeChange,
    isLiteMode = false,
    autoLiteDetected = false,
    onToggleLiteMode,
    updater,
    onSignOut,
    onReconfigureLifeWheel,
    currentUserEmail,
    shortContentBlockerEnabled = true,
    onSetShortContentBlockerEnabled
}) => {
    const [showDisableShortsConfirm, setShowDisableShortsConfirm] = useState(false);
    const isBlackText = textColorMode === 'black';
    const capabilities = useCapabilities();
    const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');

    const [localGlassLevel, setLocalGlassLevel] = useState<number>(glassLevel ?? 1);
    useEffect(() => {
        if (glassLevel !== undefined) setLocalGlassLevel(glassLevel);
    }, [glassLevel]);

    const handleSliderChange = (val: number) => {
        const clamped = Math.max(1, Math.min(10, val));
        setLocalGlassLevel(clamped);
        onGlassLevelChange?.(clamped);
    };

    const [baseline, setBaseline] = useState(stats.baselineDailyGoal / 60);
    const [target, setTarget] = useState(stats.dreamGoalSeconds / 60);
    const [rate, setRate] = useState<0.01 | 0.015 | 0.02>(stats.growthRate || 0.01);
    const [hasChanges, setHasChanges] = useState(false);
    const [newProcess, setNewProcess] = useState('');
    const [zoomFactor, setZoomFactor] = useState<number>(() =>
        typeof window !== 'undefined' && window.electronAPI?.getZoomFactor ? window.electronAPI.getZoomFactor() : 1.0
    );

    const [apiKey, setApiKey] = useState(getGeminiApiKey());
    const [isEditingKey, setIsEditingKey] = useState(false);
    const [keySavedToast, setKeySavedToast] = useState(false);
    const [availableVoices, setAvailableVoices] = useState<{ id: string; name: string }[]>([]);
    const [selectedVoice, setSelectedVoice] = useState<string>(() => getSelectedVoiceId());
    const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(() => isZeincyVoiceEnabled());
    const [killFeedback, setKillFeedback] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isProcessingImg, setIsProcessingImg] = useState(false);
    const [bgFeedback, setBgFeedback] = useState<string | null>(null);

    const pillClass = (active: boolean) =>
        active
            ? 'bg-[#FF5B1F] text-white border-[#FF5B1F] shadow-[0_0_12px_rgba(255,91,31,0.28)] font-semibold'
            : isBlackText
                ? 'bg-white border-black/10 text-zinc-600 hover:text-zinc-900 hover:border-black/25'
                : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white hover:border-white/25';

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsProcessingImg(true);
        try {
            const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const img = new window.Image();
                    img.onload = () => {
                        const maxDim = 1920;
                        let w = img.width;
                        let h = img.height;
                        if (w > maxDim || h > maxDim) {
                            if (w > h) {
                                h = Math.round((h * maxDim) / w);
                                w = maxDim;
                            } else {
                                w = Math.round((w * maxDim) / h);
                                h = maxDim;
                            }
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        if (!ctx) {
                            resolve(event.target?.result as string);
                            return;
                        }
                        ctx.drawImage(img, 0, 0, w, h);
                        resolve(canvas.toDataURL('image/jpeg', 0.85));
                    };
                    img.onerror = reject;
                    img.src = event.target?.result as string;
                };
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            onUpdateCustomBackground?.(dataUrl);
            setBgFeedback('Wallpaper updated.');
            setTimeout(() => setBgFeedback(null), 3000);
        } catch (err) {
            console.error('Failed to process custom background image:', err);
            setBgFeedback('Failed to load image.');
        } finally {
            setIsProcessingImg(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleResetBackground = () => {
        onUpdateCustomBackground?.(null);
        setBgFeedback('Reset to default wallpaper.');
        setTimeout(() => setBgFeedback(null), 3000);
    };

    useEffect(() => {
        const updateVoices = () => setAvailableVoices(getAvailableVoices());
        updateVoices();
        const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
        if (synth) {
            synth.addEventListener?.('voiceschanged', updateVoices);
        }
        const handleStorage = (e: StorageEvent) => {
            if (e.key === ZEINCY_VOICE_STORAGE_KEY) setSelectedVoice(getSelectedVoiceId());
            if (e.key === ZEINCY_VOICE_ENABLED_KEY) setIsVoiceEnabled(isZeincyVoiceEnabled());
        };
        window.addEventListener('storage', handleStorage);
        return () => {
            synth?.removeEventListener?.('voiceschanged', updateVoices);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);

    useEffect(() => {
        const updateZoom = () => {
            if (window.electronAPI?.getZoomFactor) setZoomFactor(window.electronAPI.getZoomFactor());
        };
        updateZoom();
        window.addEventListener('resize', updateZoom);
        return () => window.removeEventListener('resize', updateZoom);
    }, []);

    const handleSaveKey = () => {
        setGeminiApiKey(apiKey);
        setIsEditingKey(false);
        setKeySavedToast(true);
        setTimeout(() => setKeySavedToast(false), 2000);
    };

    const handleVoiceToggle = () => {
        const next = !isVoiceEnabled;
        setIsVoiceEnabled(next);
        setZeincyVoiceEnabled(next);
    };

    const handleVoiceChange = (v: string) => {
        const saved = setSelectedVoiceId(v);
        setSelectedVoice(saved);
    };

    const handleKillDistractions = async () => {
        if (typeof window !== 'undefined' && window.electronAPI?.getActiveWindow) {
            const win = await window.electronAPI.getActiveWindow();
            if (win?.owner?.processId) {
                await window.electronAPI.killProcess(win.owner.processId);
                setKillFeedback(`Terminated: ${win.owner?.name || 'Active App'}`);
            } else {
                setKillFeedback('No active window to terminate');
            }
            setTimeout(() => setKillFeedback(null), 3000);
        }
    };

    const handleAddProcess = () => {
        if (!newProcess.trim()) return;
        const processName = newProcess.toLowerCase().trim();
        if (!blockedApps.find(app => app.name === processName)) {
            const newApp: BlockedApp = {
                id: `custom-${Math.random().toString(36).substr(2, 5)}`,
                name: processName,
                icon: 'AlertTriangle',
                tier: 'SOFT',
                limit: 2,
                used: 0,
                weekStartDate: Date.now(),
                isLocked: false
            };
            onUpdateBlockedApps([...blockedApps, newApp]);
        }
        setNewProcess('');
    };

    const handleRemoveProcess = (appId: string) => {
        onUpdateBlockedApps(blockedApps.filter(app => app.id !== appId));
    };

    const handleSaveGrowth = () => {
        const newStats = {
            ...stats,
            baselineDailyGoal: baseline * 60,
            dailyGoalSeconds: baseline * 60,
            currentGoalMinutes: baseline,
            dreamGoalSeconds: target * 60,
            growthRate: rate
        };
        onUpdateStats(newStats);
        saveStats(newStats);
        setHasChanges(false);
    };

    const handleChange = <T,>(setter: React.Dispatch<React.SetStateAction<T>>, value: T) => {
        setter(value);
        setHasChanges(true);
    };

    const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
        { id: 'appearance', label: 'Appearance', icon: <Sparkles size={14} /> },
        { id: 'focus', label: 'Focus & Clock', icon: <Clock size={14} /> },
        { id: 'guardian', label: 'Guardian', icon: <Shield size={14} /> },
        { id: 'system', label: 'AI & System', icon: <Bot size={14} /> },
    ];

    const currentGoalPreview = baseline * 60;
    const projectedNext = currentGoalPreview * (1 + rate);

    return (
        <div className={`font-content preserve-case-scope w-full h-full px-4 sm:px-6 pt-3 pb-16 overflow-y-auto no-scrollbar scroll-smooth ${isBlackText ? 'text-zinc-900' : 'text-white'}`}>
            <div className="max-w-5xl mx-auto flex flex-col space-y-5">
                <SectionHeader
                    title="Settings"
                    badge="Preferences"
                    subtitle="Cleanly organized controls for appearance, focus clock, guardian limits, and AI"
                    icon={<Settings2 size={18} />}
                    isLight={isBlackText}
                />

                {/* Minimalist Segmented Navigation */}
                <div
                    className={`p-1.5 rounded-2xl border grid grid-cols-2 sm:grid-cols-4 gap-1.5 ${
                        isBlackText ? 'bg-black/[0.04] border-black/[0.08]' : 'bg-white/[0.03] border-white/[0.08]'
                    }`}
                >
                    {tabs.map((tab) => {
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-2.5 px-3 rounded-xl font-heading text-[16px] leading-none uppercase tracking-[0.06em] flex items-center justify-center gap-2 transition-all cursor-pointer ${
                                    active
                                        ? 'bg-[#FF5B1F] text-white shadow-[0_4px_16px_rgba(255,91,31,0.3)]'
                                        : isBlackText
                                            ? 'text-zinc-600 hover:text-zinc-900 hover:bg-black/[0.04]'
                                            : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                                }`}
                            >
                                {tab.icon}
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* 1. APPEARANCE TAB */}
                {activeTab === 'appearance' && (
                    <div className="space-y-5 animate-fadeIn">
                        <SettingsCard
                            title="Display & Typography"
                            subtitle="Scale, text size, and theme contrast"
                            icon={<Maximize2 size={16} />}
                            isLight={isBlackText}
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {window.electronAPI?.getZoomFactor && (
                                    <SettingsRow
                                        label="Interface Scale"
                                        description={`Current: ${Math.round(zoomFactor * 100)}%`}
                                        icon={<Maximize2 size={15} />}
                                        isLight={isBlackText}
                                        vertical
                                    >
                                        <div className="flex flex-wrap items-center gap-1.5 font-content tabular-nums text-xs">
                                            {[0.69, 0.70, 0.75, 0.76, 0.80, 1.0].map((factor) => {
                                                const pct = Math.round(factor * 100);
                                                return (
                                                    <button
                                                        key={factor}
                                                        type="button"
                                                        onClick={() => {
                                                            localStorage.setItem('zenith_zoom_factor', String(factor));
                                                            window.electronAPI.setZoomFactor(factor);
                                                            setZoomFactor(factor);
                                                        }}
                                                        className={`px-3 py-1.5 rounded-lg border transition-all cursor-pointer whitespace-nowrap ${pillClass(Math.round(zoomFactor * 100) === pct)}`}
                                                    >
                                                        {pct}%
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </SettingsRow>
                                )}

                                <SettingsRow
                                    label="App Font Size"
                                    description="Scales text and popup cards"
                                    icon={<Type size={15} />}
                                    isLight={isBlackText}
                                >
                                    <div className="flex items-center gap-1.5 font-content tabular-nums text-xs">
                                        {(['normal', 'large', 'xl'] as const).map((s) => (
                                            <button
                                                key={s}
                                                type="button"
                                                onClick={() => onTextSizeChange(s)}
                                                className={`px-2.5 py-1.5 rounded-lg border capitalize transition-all cursor-pointer ${pillClass(textSize === s)}`}
                                            >
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                </SettingsRow>

                                <SettingsRow
                                    label="Theme Contrast"
                                    description="Match text to light or dark wallpaper"
                                    icon={<Type size={15} />}
                                    isLight={isBlackText}
                                >
                                    <div className="flex items-center gap-1.5 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => onSetTextColorMode?.('white')}
                                            className={`px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${pillClass(!isBlackText)}`}
                                        >
                                            Dark
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onSetTextColorMode?.('black')}
                                            className={`px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${pillClass(isBlackText)}`}
                                        >
                                            Light
                                        </button>
                                    </div>
                                </SettingsRow>

                                <SettingsRow
                                    label="Sidebar Glassmorphism"
                                    description="Frosted blur on navigation bar"
                                    icon={<Layout size={15} />}
                                    isLight={isBlackText}
                                >
                                    <ToggleSwitch checked={isSidebarGlass} onToggle={onToggleSidebarGlass} ariaLabel="Toggle sidebar glass" />
                                </SettingsRow>

                                <div
                                    className={`p-3.5 rounded-xl border space-y-3 ${
                                        isBlackText
                                            ? 'bg-black/[0.025] border-black/[0.06]'
                                            : 'bg-white/[0.03] border-white/[0.07]'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        <div
                                            className={`p-2 rounded-lg border shrink-0 ${
                                                isBlackText
                                                    ? 'bg-white border-black/[0.08] text-zinc-700'
                                                    : 'bg-white/[0.05] border-white/[0.08] text-zinc-300'
                                            }`}
                                        >
                                            <Sparkles size={15} />
                                        </div>
                                        <div className="min-w-0">
                                            <div className={`text-xs font-semibold ${isBlackText ? 'text-zinc-900' : 'text-zinc-100'}`}>
                                                Accent Color & Gradients
                                            </div>
                                            <div className={`text-[11px] ${isBlackText ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                                Live accent across buttons, charts, and glow
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {ACCENT_THEMES.map((theme) => {
                                            const active = accentTheme === theme.id;
                                            const swatchColor = isBlackText ? theme.swatchLight : theme.swatchDark;
                                            return (
                                                <button
                                                    key={theme.id}
                                                    type="button"
                                                    onClick={() => onAccentThemeChange?.(theme.id)}
                                                    aria-pressed={active}
                                                    className={`px-3 py-1.5 rounded-xl border text-xs whitespace-nowrap flex items-center gap-2 transition-all cursor-pointer ${
                                                        active
                                                            ? 'bg-[#FF5B1F] border-[#FF5B1F] font-semibold shadow-[0_0_12px_rgba(255,91,31,0.28)]'
                                                            : pillClass(false)
                                                    }`}
                                                >
                                                    <span
                                                        className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
                                                            active ? 'border-white/70' : 'border-white/25'
                                                        }`}
                                                        style={{ backgroundColor: swatchColor }}
                                                    />
                                                    <span>{theme.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </SettingsCard>

                        <SettingsCard
                            title="Wallpaper & Glass"
                            subtitle="Custom background and widget transparency"
                            icon={<Image size={16} />}
                            isLight={isBlackText}
                        >
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                                <div className="md:col-span-5">
                                    <div className={`relative h-40 w-full rounded-xl overflow-hidden border ${isBlackText ? 'border-black/10 bg-zinc-200' : 'border-white/10 bg-black/60'}`}>
                                        <img
                                            src={customBackground || minimalBg}
                                            alt="Active Background"
                                            className="w-full h-full object-cover transition-opacity duration-300"
                                            style={{ opacity: bgOpacity ?? 0.4 }}
                                        />
                                        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-content tabular-nums">
                                            <span className="px-2 py-0.5 rounded-full bg-black/70 text-zinc-200">
                                                {customBackground ? 'Custom Image' : 'Default'}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full bg-black/70 text-zinc-300">
                                                {Math.round((bgOpacity ?? 0.4) * 100)}%
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="md:col-span-7 space-y-3">
                                    <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={isProcessingImg}
                                            className="px-3.5 py-2 bg-[#FF5B1F] hover:bg-[#FF7138] text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                                        >
                                            <Upload size={14} />
                                            <span>{isProcessingImg ? 'Processing...' : 'Choose Wallpaper'}</span>
                                        </button>
                                        {customBackground && (
                                            <button
                                                type="button"
                                                onClick={handleResetBackground}
                                                className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer ${pillClass(false)}`}
                                            >
                                                <RotateCcw size={13} />
                                                <span>Reset</span>
                                            </button>
                                        )}
                                        {bgFeedback && (
                                            <span className="text-xs text-[#FF7A45] flex items-center gap-1">
                                                <Check size={12} /> {bgFeedback}
                                            </span>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        {[
                                            { id: 'all' as const, label: 'All Screens' },
                                            { id: 'minimal' as const, label: 'Focus Mode Only' }
                                        ].map((s) => (
                                            <button
                                                key={s.id}
                                                type="button"
                                                onClick={() => onUpdateBgScope?.(s.id)}
                                                className={`py-2 px-3 rounded-xl border text-xs transition-all cursor-pointer ${pillClass(bgScope === s.id)}`}
                                            >
                                                {s.label}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="grid grid-cols-4 gap-2">
                                        {[0.2, 0.4, 0.6, 0.8].map((op) => (
                                            <button
                                                key={op}
                                                type="button"
                                                onClick={() => onUpdateBgOpacity?.(op)}
                                                className={`py-1.5 rounded-xl border text-xs font-content tabular-nums transition-all cursor-pointer ${pillClass((bgOpacity ?? 0.4) === op)}`}
                                            >
                                                {Math.round(op * 100)}%
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className={`pt-4 border-t space-y-3 ${isBlackText ? 'border-black/[0.07]' : 'border-white/[0.08]'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className={`text-xs font-semibold ${isBlackText ? 'text-zinc-900' : 'text-zinc-100'}`}>
                                            Glassmorphism
                                        </div>
                                        <div className={`text-[11px] ${isBlackText ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                            Applies to all panels & widgets · {getGlassStyles(localGlassLevel, isBlackText).description}
                                        </div>
                                    </div>
                                    <span className="text-xs font-content tabular-nums font-semibold text-[#FF5B1F]">
                                        {localGlassLevel}/10
                                    </span>
                                </div>

                                <input
                                    type="range"
                                    min="1"
                                    max="10"
                                    step="1"
                                    value={localGlassLevel}
                                    onInput={(e) => handleSliderChange(parseInt((e.target as HTMLInputElement).value, 10))}
                                    onChange={(e) => handleSliderChange(parseInt(e.target.value, 10))}
                                    className="w-full h-2 bg-zinc-500/25 rounded-lg appearance-none cursor-pointer accent-[#FF5B1F]"
                                />

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {[
                                        { label: 'Transparent', val: 1, active: localGlassLevel === 1 },
                                        { label: 'Soft Sheen', val: 3, active: localGlassLevel >= 2 && localGlassLevel <= 4 },
                                        { label: 'Frosted Glass', val: 6, active: localGlassLevel >= 5 && localGlassLevel <= 7 },
                                        { label: 'Solid Opaque', val: 10, active: localGlassLevel >= 8 },
                                    ].map((preset) => (
                                        <button
                                            key={preset.val}
                                            type="button"
                                            onClick={() => handleSliderChange(preset.val)}
                                            className={`py-2 px-2.5 rounded-xl border text-xs transition-all cursor-pointer ${pillClass(preset.active)}`}
                                        >
                                            {preset.label}
                                        </button>
                                    ))}
                                </div>

                                <div className={`pt-3 mt-1 border-t flex items-center justify-between gap-3 ${isBlackText ? 'border-black/[0.07]' : 'border-white/[0.08]'}`}>
                                    <div>
                                        <div className={`text-xs font-semibold ${isBlackText ? 'text-zinc-900' : 'text-zinc-100'}`}>
                                            Glass Blur (Disable Lite Mode)
                                        </div>
                                        <div className={`text-[11px] ${isBlackText ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                            {isLiteMode
                                                ? autoLiteDetected
                                                    ? 'Auto Lite Mode disabled blur on this device — toggle on for frosted glass.'
                                                    : 'Lite Mode active — blur & heavy animations disabled.'
                                                : 'Frosted backdrop blur enabled across all panels.'}
                                        </div>
                                    </div>
                                    <ToggleSwitch
                                        checked={!isLiteMode}
                                        onToggle={onToggleLiteMode}
                                        ariaLabel="Toggle glass blur and Lite Mode"
                                    />
                                </div>
                            </div>
                        </SettingsCard>
                    </div>
                )}

                {/* 2. FOCUS & CLOCK TAB */}
                {activeTab === 'focus' && (
                    <div className="space-y-5 animate-fadeIn">
                        <SettingsCard
                            title="Focus Clock"
                            subtitle="Customize timer proportions, font style, and floating desktop widgets"
                            icon={<Clock size={16} />}
                            isLight={isBlackText}
                        >
                            <div className="space-y-3">
                                <SettingsRow
                                    label="Timer Display Size"
                                    description="Scale the central focus clock"
                                    icon={<Clock size={15} />}
                                    isLight={isBlackText}
                                >
                                    <div className="flex flex-wrap items-center gap-1.5 font-content tabular-nums text-xs">
                                        {([
                                            { id: 'normal', label: 'Normal' },
                                            { id: 'large', label: 'Large' },
                                            { id: 'xl', label: 'XL' },
                                            { id: 'huge', label: 'Huge' }
                                        ] as const).map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => onTimerSizeChange?.(item.id)}
                                                className={`px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${pillClass(timerSize === item.id)}`}
                                            >
                                                {item.label}
                                            </button>
                                        ))}
                                    </div>
                                </SettingsRow>

                                <SettingsRow
                                    label="Timer Font Style"
                                    description="Choose the typeface for the clock digits"
                                    icon={<Type size={15} />}
                                    isLight={isBlackText}
                                >
                                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                        {(Object.keys(TIMER_FONT_MAP) as TimerFontStyle[]).map((key) => {
                                            const entry = TIMER_FONT_MAP[key];
                                            return (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    onClick={() => onTimerFontChange?.(key)}
                                                    style={{ fontFamily: entry.family }}
                                                    className={`px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${pillClass(timerFont === key)}`}
                                                >
                                                    {entry.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </SettingsRow>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                                    <SettingsRow
                                        label="Focus Goal Widget"
                                        description="Floating desktop progress pill"
                                        icon={<Layout size={15} />}
                                        isLight={isBlackText}
                                    >
                                        <ToggleSwitch checked={isGoalWidgetOpen} onToggle={onToggleGoalWidget} ariaLabel="Toggle focus goal widget" />
                                    </SettingsRow>
                                    <SettingsRow
                                        label="Habit Widget"
                                        description="Floating daily protocols widget"
                                        icon={<Zap size={15} />}
                                        isLight={isBlackText}
                                    >
                                        <ToggleSwitch checked={isHabitWidgetOpen} onToggle={onToggleHabitWidget} ariaLabel="Toggle habit widget" />
                                    </SettingsRow>
                                </div>
                            </div>
                        </SettingsCard>

                        <SettingsCard
                            title="Progressive Daily Goal"
                            subtitle="Set your daily baseline and automatic growth velocity"
                            icon={<TrendingUp size={16} />}
                            isLight={isBlackText}
                        >
                            <div className="space-y-5">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div className="space-y-2">
                                        <div className="flex justify-between text-xs font-content tabular-nums">
                                            <span className={isBlackText ? 'text-zinc-600' : 'text-zinc-400'}>Baseline Daily Goal</span>
                                            <span className="font-bold">{formatGoalDuration(baseline)}{baseline >= 60 ? ` (${baseline}m)` : ''}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="15"
                                            max="480"
                                            step="15"
                                            value={baseline}
                                            onChange={(e) => handleChange(setBaseline, parseInt(e.target.value, 10))}
                                            className="w-full accent-[#FF5B1F] h-2 bg-zinc-500/25 rounded-lg cursor-pointer"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex justify-between text-xs font-content tabular-nums">
                                            <span className={isBlackText ? 'text-zinc-600' : 'text-zinc-400'}>Target Goal</span>
                                            <span className="font-bold">{formatGoalDuration(target)}{target >= 60 ? ` (${target}m)` : ''}</span>
                                        </div>
                                        <input
                                            type="range"
                                            min={baseline}
                                            max="720"
                                            step="15"
                                            value={target}
                                            onChange={(e) => handleChange(setTarget, parseInt(e.target.value, 10))}
                                            className="w-full accent-[#FF5B1F] h-2 bg-zinc-500/25 rounded-lg cursor-pointer"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-2.5">
                                    {GROWTH_RATES.map((r) => (
                                        <button
                                            key={r}
                                            type="button"
                                            onClick={() => handleChange(setRate, r)}
                                            className={`py-2.5 rounded-xl border text-xs font-content tabular-nums transition-all cursor-pointer ${pillClass(rate === r)}`}
                                        >
                                            {(r * 100).toFixed(1)}% / day
                                        </button>
                                    ))}
                                </div>

                                <div className={`p-4 rounded-xl border flex items-center justify-between ${isBlackText ? 'bg-black/[0.025] border-black/[0.07]' : 'bg-white/[0.03] border-white/[0.08]'}`}>
                                    <div>
                                        <span className={`text-[10px] font-content tabular-nums uppercase ${isBlackText ? 'text-zinc-500' : 'text-zinc-400'}`}>Current</span>
                                        <div className="text-base font-content tabular-nums font-bold">{formatGoalDuration(currentGoalPreview / 60)}</div>
                                    </div>
                                    <ArrowRight size={16} className="text-[#FF5B1F]" />
                                    <div className="text-right">
                                        <span className={`text-[10px] font-content tabular-nums uppercase ${isBlackText ? 'text-zinc-500' : 'text-zinc-400'}`}>Next Day</span>
                                        <div className="text-base font-content tabular-nums font-bold text-[#FF5B1F]">{formatGoalDuration(projectedNext / 60)}</div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleSaveGrowth}
                                    disabled={!hasChanges}
                                    className="w-full bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold uppercase tracking-wider py-3 rounded-xl transition-all flex items-center justify-center gap-2 text-xs font-content tabular-nums disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    <Save size={15} /> Save Goal Changes
                                </button>
                            </div>
                        </SettingsCard>
                    </div>
                )}

                {/* 3. GUARDIAN TAB */}
                {activeTab === 'guardian' && (
                    <div className="space-y-5 animate-fadeIn">
                        {(!capabilities.activeWindowMonitoring || !capabilities.urlInspection || !capabilities.tabClose || !capabilities.processKill) && (
                            <div
                                role="status"
                                className={`rounded-2xl border p-4 space-y-2.5 ${
                                    isBlackText
                                        ? 'bg-amber-50 border-amber-200 text-amber-900'
                                        : 'bg-amber-500/10 border-amber-500/25 text-amber-200'
                                }`}
                            >
                                <p className="text-xs font-semibold">
                                    {capabilities.reason || 'Some OS-level Guardian controls are unavailable on this platform.'}
                                </p>
                                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono uppercase tracking-wider">
                                    {[
                                        { label: 'Window Monitor', ok: capabilities.activeWindowMonitoring },
                                        { label: 'URL Check', ok: capabilities.urlInspection },
                                        { label: 'Auto-Close Tabs', ok: capabilities.tabClose },
                                        { label: 'Kill Process', ok: capabilities.processKill },
                                    ].map((item) => (
                                        <span
                                            key={item.label}
                                            className={`px-2 py-0.5 rounded-full border ${
                                                item.ok
                                                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                                                    : isBlackText
                                                        ? 'bg-black/5 border-black/15 text-zinc-600'
                                                        : 'bg-white/5 border-white/10 text-zinc-400'
                                            }`}
                                        >
                                            {item.label}: {item.ok ? 'On' : 'Unavailable'}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <SettingsCard
                            title="Guardian & Surveillance"
                            subtitle="Presence detection and active distraction termination"
                            icon={<ShieldAlert size={16} />}
                            isLight={isBlackText}
                        >
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <SettingsRow
                                    label="Block Shorts & Reels"
                                    description="Completely blocks YouTube Shorts and Reels to grow your daily streak"
                                    icon={<ShieldBan size={15} />}
                                    isLight={isBlackText}
                                >
                                    <ToggleSwitch
                                        checked={shortContentBlockerEnabled}
                                        onToggle={() => {
                                            if (shortContentBlockerEnabled) {
                                                setShowDisableShortsConfirm(true);
                                            } else {
                                                onSetShortContentBlockerEnabled?.(true);
                                            }
                                        }}
                                        ariaLabel="Toggle Shorts & Reels blocking"
                                    />
                                </SettingsRow>

                                <SettingsRow
                                    label="Retinal Surveillance"
                                    description={isVisionEnabled ? 'AI presence active (XP x1.5)' : 'Presence detection offline'}
                                    isLight={isBlackText}
                                >
                                    <ToggleSwitch checked={isVisionEnabled} onToggle={() => setIsVisionEnabled(!isVisionEnabled)} ariaLabel="Toggle retinal surveillance" />
                                </SettingsRow>

                                <SettingsRow
                                    label="Kill Distraction Process"
                                    description={
                                        !capabilities.processKill
                                            ? 'Windows desktop app required'
                                            : killFeedback || 'Close the current active window'
                                    }
                                    isLight={isBlackText}
                                >
                                    <button
                                        type="button"
                                        disabled={!capabilities.processKill}
                                        onClick={handleKillDistractions}
                                        title={!capabilities.processKill ? 'Requires Windows desktop app' : 'Close active distraction window'}
                                        className="px-3.5 py-2 bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-rose-500/15"
                                    >
                                        <ShieldAlert size={13} /> Kill Active
                                    </button>
                                </SettingsRow>
                            </div>
                        </SettingsCard>

                        <SettingsCard
                            title="App Daily Time Limits"
                            subtitle="Set custom distracting limits for apps and websites"
                            icon={<Shield size={16} />}
                            isLight={isBlackText}
                        >
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={newProcess}
                                    onChange={(e) => setNewProcess(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleAddProcess()}
                                    placeholder="Add app or site name (e.g. chrome, steam)..."
                                    className={`px-4 py-2.5 text-xs rounded-xl flex-1 outline-none font-content tabular-nums border ${
                                        isBlackText
                                            ? 'bg-white border-black/15 text-zinc-900 focus:border-[#FF5B1F]'
                                            : 'bg-black/40 border-white/10 text-white focus:border-[#FF5B1F]'
                                    }`}
                                />
                                <button
                                    type="button"
                                    onClick={handleAddProcess}
                                    className="px-4 bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-semibold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Plus size={15} /> Add
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {blockedApps.map((app) => {
                                    const usedVal = app.used || 0;
                                    const limitVal = app.limit || 1;
                                    const usedPercent = Math.min(100, (usedVal / limitVal) * 100);

                                    return (
                                        <div
                                            key={app.id}
                                            className={`p-4 rounded-xl border space-y-3 ${
                                                isBlackText ? 'bg-black/[0.02] border-black/[0.08]' : 'bg-white/[0.025] border-white/[0.08]'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold uppercase tracking-wider truncate">
                                                    {app.name}
                                                </span>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <select
                                                        value={app.limit}
                                                        onChange={(e) => {
                                                            const limit = parseInt(e.target.value, 10);
                                                            onUpdateBlockedApps(blockedApps.map(a =>
                                                                a.id === app.id ? { ...a, limit, weekStartDate: Date.now(), isLocked: false } : a
                                                            ));
                                                        }}
                                                        className={`border text-xs py-1 px-2 rounded-lg outline-none font-content tabular-nums cursor-pointer ${
                                                            isBlackText
                                                                ? 'bg-white border-black/15 text-zinc-900'
                                                                : 'bg-black/50 border-white/15 text-white'
                                                        }`}
                                                    >
                                                        {LIMIT_OPTIONS.map((mins) => (
                                                            <option key={mins} value={mins}>
                                                                {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                                                            </option>
                                                        ))}
                                                    </select>

                                                    {usedVal > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                onUpdateBlockedApps(blockedApps.map(a =>
                                                                    a.id === app.id ? { ...a, used: 0 } : a
                                                                ));
                                                            }}
                                                            className={`px-2 py-1 text-[10px] font-content tabular-nums rounded-lg border cursor-pointer ${pillClass(false)}`}
                                                        >
                                                            Reset
                                                        </button>
                                                    )}

                                                    {!app.isLocked && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveProcess(app.id)}
                                                            aria-label={`Remove ${app.name}`}
                                                            className="p-1 text-zinc-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                                                        >
                                                            <X size={14} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <div className={`flex justify-between text-[10px] font-content tabular-nums ${isBlackText ? 'text-zinc-500' : 'text-zinc-400'}`}>
                                                    <span>Used: {Math.floor(usedVal)}m</span>
                                                    <span>Limit: {limitVal}m</span>
                                                </div>
                                                <div className={`w-full h-1.5 rounded-full overflow-hidden ${isBlackText ? 'bg-black/10' : 'bg-white/10'}`}>
                                                    <div
                                                        className="h-full bg-[#FF5B1F] rounded-full transition-all duration-300"
                                                        style={{ width: `${usedPercent}%` }}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </SettingsCard>
                    </div>
                )}

                {/* 4. AI & SYSTEM TAB */}
                {activeTab === 'system' && (
                    <div className="space-y-5 animate-fadeIn">
                        <SettingsCard
                            title="Zeincy AI & Voice"
                            subtitle="API credentials and speech synthesis settings"
                            icon={<Bot size={16} />}
                            isLight={isBlackText}
                        >
                            <div className="space-y-3">
                                <SettingsRow
                                    label="Gemini API Key"
                                    description={apiKey ? `Configured (••••${apiKey.slice(-6)})` : 'Using default engine key'}
                                    icon={<Key size={15} />}
                                    isLight={isBlackText}
                                    vertical={isEditingKey}
                                >
                                    {isEditingKey ? (
                                        <div className="flex gap-2 w-full">
                                            <input
                                                type="password"
                                                value={apiKey}
                                                onChange={(e) => setApiKey(e.target.value)}
                                                placeholder="Enter Gemini API Key..."
                                                className={`flex-1 rounded-xl px-3 py-2 text-xs font-content tabular-nums outline-none border ${
                                                    isBlackText ? 'bg-white border-black/15 text-zinc-900' : 'bg-black/60 border-white/15 text-white'
                                                }`}
                                            />
                                            <button
                                                type="button"
                                                onClick={handleSaveKey}
                                                className="px-3.5 py-2 bg-[#FF5B1F] text-white font-semibold text-xs rounded-xl cursor-pointer"
                                            >
                                                Save
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setIsEditingKey(false)}
                                                className={`px-3 py-2 rounded-xl border text-xs cursor-pointer ${pillClass(false)}`}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            {keySavedToast && (
                                                <span className="text-xs font-content tabular-nums text-[#FF5B1F] flex items-center gap-1">
                                                    <Check size={12} /> Saved
                                                </span>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => setIsEditingKey(true)}
                                                className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${pillClass(false)}`}
                                            >
                                                Change Key
                                            </button>
                                        </div>
                                    )}
                                </SettingsRow>

                                <SettingsRow
                                    label="Voice Synthesis Profile"
                                    description="Select Zeincy's spoken voice"
                                    icon={<Volume2 size={15} />}
                                    isLight={isBlackText}
                                >
                                    <div className="flex flex-col items-end gap-1.5">
                                        <div className="flex items-center gap-2">
                                            <select
                                                value={selectedVoice}
                                                onChange={(e) => handleVoiceChange(e.target.value)}
                                                className={`border text-xs font-content tabular-nums rounded-xl px-3 py-2 outline-none cursor-pointer max-w-[220px] ${
                                                    isBlackText ? 'bg-white border-black/15 text-zinc-900' : 'bg-black/60 border-white/15 text-zinc-200'
                                                }`}
                                            >
                                                {selectedVoice && !availableVoices.some(v => v.id === selectedVoice) && (
                                                    <option key={selectedVoice} value={selectedVoice} className="bg-neutral-900 text-white">
                                                        {selectedVoice}
                                                    </option>
                                                )}
                                                {availableVoices.map((voice) => (
                                                    <option key={voice.id} value={voice.id} className="bg-neutral-900 text-white">
                                                        {voice.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <button
                                                type="button"
                                                onClick={() => speakZeincy('Voice check complete. Zeincy is online and ready.', selectedVoice, undefined, { ignoreMute: true })}
                                                className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${pillClass(false)}`}
                                                title="Play test voice"
                                            >
                                                <Volume2 size={13} /> Test
                                            </button>
                                        </div>
                                        <p className={`text-[10px] font-content text-right max-w-[280px] leading-snug ${isBlackText ? 'text-zinc-500' : 'text-zinc-500'}`}>
                                            Google online voices need internet and fall back to a local Windows voice offline. Local Windows voices stay consistent online and offline.
                                        </p>
                                    </div>
                                </SettingsRow>

                                <SettingsRow
                                    label="AI Voice Output"
                                    description={isVoiceEnabled ? 'Speaks responses aloud' : 'Muted (text only)'}
                                    icon={isVoiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                                    isLight={isBlackText}
                                >
                                    <ToggleSwitch checked={isVoiceEnabled} onToggle={handleVoiceToggle} ariaLabel="Toggle AI voice output" />
                                </SettingsRow>
                            </div>
                        </SettingsCard>

                        {updater && (
                            <SettingsCard
                                title="App Updates"
                                subtitle="Download and install bug fixes right inside the app"
                                icon={<Download size={16} />}
                                isLight={isBlackText}
                            >
                                <SettingsRow
                                    label={updater.currentVersion ? `Current Version · v${updater.currentVersion}` : 'Desktop App Updates'}
                                    description={
                                        updater.status === 'checking'
                                            ? 'Checking GitHub Releases…'
                                            : updater.status === 'available'
                                                ? `Version ${updater.availableVersion} found${updater.sizeMB ? ` (${updater.sizeMB} MB)` : ''} — downloading…`
                                                : updater.status === 'downloading'
                                                    ? `Downloading v${updater.availableVersion} (${updater.percent}%${updater.sizeMB ? ` of ${updater.sizeMB} MB` : ''})…`
                                                    : updater.status === 'downloaded'
                                                        ? updater.mode === 'instant'
                                                            ? `v${updater.availableVersion} ready — click to reload in-place.`
                                                            : `v${updater.availableVersion} ready — restart to apply.`
                                                        : updater.message || 'UI & feature updates apply in ~1–2 MB instantly.'
                                    }
                                    icon={updater.mode === 'instant' ? <Zap size={15} /> : <Download size={15} />}
                                    isLight={isBlackText}
                                >
                                    {updater.status === 'downloaded' ? (
                                        <button
                                            type="button"
                                            onClick={updater.installUpdate}
                                            className="px-3.5 py-2 bg-[#FF5B1F] hover:bg-[#ff6e38] text-white rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-[0_4px_14px_rgba(255,91,31,0.35)] cursor-pointer"
                                        >
                                            {updater.mode === 'instant' ? <Zap size={13} /> : <RefreshCw size={13} />}
                                            {updater.mode === 'instant' ? 'Reload to Update' : 'Update & Restart'}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={updater.status === 'checking' || updater.status === 'downloading' || updater.status === 'available'}
                                            onClick={updater.checkForUpdates}
                                            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${pillClass(false)}`}
                                        >
                                            <RefreshCw size={13} className={updater.status === 'checking' ? 'animate-spin' : ''} />
                                            {updater.status === 'checking'
                                                ? 'Checking…'
                                                : updater.status === 'downloading'
                                                    ? `${updater.percent}%`
                                                    : 'Check for Updates'}
                                        </button>
                                    )}
                                </SettingsRow>

                                {(updater.status === 'downloading' || updater.status === 'available') && (
                                    <div className={`h-1.5 w-full rounded-full overflow-hidden ${isBlackText ? 'bg-black/10' : 'bg-white/10'}`}>
                                        <div
                                            className="h-full bg-[#FF5B1F] transition-all duration-300"
                                            style={{ width: `${Math.max(4, updater.percent)}%` }}
                                        />
                                    </div>
                                )}
                            </SettingsCard>
                        )}

                        <SettingsCard
                            title="System Maintenance"
                            subtitle="Backup, restore, or reset local state"
                            icon={<RefreshCw size={16} />}
                            isLight={isBlackText}
                        >
                            {onReconfigureLifeWheel && (
                                <SettingsRow
                                    label="Life Wheel Setup"
                                    description="Update Deep Focus, routines, protocols & habits without losing history"
                                    icon={<Target size={15} />}
                                    isLight={isBlackText}
                                >
                                    <button
                                        type="button"
                                        onClick={onReconfigureLifeWheel}
                                        className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${pillClass(false)}`}
                                    >
                                        <Target size={13} /> Reconfigure Life Wheel
                                    </button>
                                </SettingsRow>
                            )}

                            {onSignOut && (
                                <SettingsRow
                                    label="Account"
                                    description={currentUserEmail ? `Signed in as ${currentUserEmail}` : 'Local Offline Workspace'}
                                    icon={<LogOut size={15} />}
                                    isLight={isBlackText}
                                >
                                    <button
                                        type="button"
                                        onClick={onSignOut}
                                        className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${pillClass(false)}`}
                                    >
                                        <LogOut size={13} /> Sign Out / Switch Account
                                    </button>
                                </SettingsRow>
                            )}

                            <SettingsRow
                                label="Backup & Restore Data"
                                description="Export/import local sessions, habits & overrides as JSON"
                                icon={<Save size={15} />}
                                isLight={isBlackText}
                            >
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const payload = {
                                                exportedAt: new Date().toISOString(),
                                                stats,
                                                sharedDistractionPool: readSharedDistractionPool(),
                                                ytUsualOverrides: getYouTubeUsualOverrides(),
                                                blockedApps,
                                            };
                                            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                                            const url = URL.createObjectURL(blob);
                                            const a = document.createElement('a');
                                            a.href = url;
                                            a.download = `zenith-backup-${new Date().toISOString().split('T')[0]}.json`;
                                            a.click();
                                            URL.revokeObjectURL(url);
                                        }}
                                        className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${pillClass(false)}`}
                                    >
                                        <Save size={13} /> Export
                                    </button>
                                    <label className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${pillClass(false)}`}>
                                        <Upload size={13} /> Import
                                        <input
                                            type="file"
                                            accept="application/json,.json"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                const reader = new FileReader();
                                                reader.onload = () => {
                                                    try {
                                                        const parsed = JSON.parse(String(reader.result || '{}'));
                                                        if (parsed.stats) {
                                                            const { merged } = mergeUserStats(stats, parsed.stats);
                                                            onUpdateStats(merged);
                                                        }
                                                        if (parsed.sharedDistractionPool) {
                                                            mergeSharedDistractionPool(parsed.sharedDistractionPool, SHARED_DISTRACTION_LIMIT_MINUTES);
                                                        }
                                                        if (Array.isArray(parsed.ytUsualOverrides)) {
                                                            mergeYouTubeUsualOverrides(parsed.ytUsualOverrides);
                                                        }
                                                        if (Array.isArray(parsed.blockedApps)) {
                                                            onUpdateBlockedApps(parsed.blockedApps);
                                                        }
                                                        alert('Backup imported & merged safely. Reload to refresh all views.');
                                                    } catch {
                                                        alert('Invalid backup JSON file.');
                                                    }
                                                };
                                                reader.readAsText(file);
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                </div>
                            </SettingsRow>

                            <SettingsRow
                                label="Purge Local Cache"
                                description="Clear local storage and reload defaults"
                                icon={<RefreshCw size={15} />}
                                isLight={isBlackText}
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (confirm('Purge local cache? This will reset local settings.')) {
                                            localStorage.clear();
                                            window.location.reload();
                                        }
                                    }}
                                    className="px-3.5 py-2 bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
                                >
                                    <RefreshCw size={13} /> Purge
                                </button>
                            </SettingsRow>
                        </SettingsCard>
                    </div>
                )}
            </div>

            {showDisableShortsConfirm && (
                <PopupShell
                    size="sm"
                    accent="danger"
                    zIndexClass="z-[9999]"
                    onClose={() => setShowDisableShortsConfirm(false)}
                    className="max-w-[420px] font-sans preserve-case-scope"
                >
                    <div className="space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl border border-rose-500/35 bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                                <ShieldBan size={18} />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-base font-bold popup-title leading-snug">
                                    Turn Off Shorts &amp; Reels Blocking?
                                </h3>
                                <p className="text-xs popup-muted mt-1 leading-relaxed">
                                    Are you sure you want to turn off short content detection? Your Shorts &amp; Reels streak will be reset to 0.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => setShowDisableShortsConfirm(false)}
                                className="flex-1 min-h-10 py-2 px-4 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                            >
                                Keep Protection On
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowDisableShortsConfirm(false);
                                    onSetShortContentBlockerEnabled?.(false);
                                }}
                                className={`min-h-10 py-2 px-4 rounded-xl border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                                    isBlackText
                                        ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                        : 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-rose-500/25'
                                }`}
                            >
                                Turn Off &amp; Reset Streak
                            </button>
                        </div>
                    </div>
                </PopupShell>
            )}
        </div>
    );
};
