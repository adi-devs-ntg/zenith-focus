import React, { useState, useEffect, useRef } from 'react';
import { UserStats, BlockedApp } from '../types';
import { 
    Settings2, TrendingUp, AlertTriangle, ArrowRight, Save, Shield, 
    Plus, X, Lock, Layout, Target, Zap, Maximize2, Type, RefreshCw,
    Bot, Volume2, VolumeX, Key, ShieldAlert, Check,
    Image, Upload, RotateCcw, Sparkles, Palette, Clock
} from 'lucide-react';
import { saveStats } from '../utils/storage';
import { getCohereApiKey, setCohereApiKey, getAvailableVoices } from '../utils/cohere';
import minimalBg from '../public/minimal-bg.png';

interface SettingsViewProps {
    isVisionEnabled: boolean;
    setIsVisionEnabled: (enabled: boolean) => void;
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
    customBackground?: string | null;
    onUpdateCustomBackground?: (bg: string | null) => void;
    bgOpacity?: number;
    onUpdateBgOpacity?: (opacity: number) => void;
    bgScope?: 'minimal' | 'all';
    onUpdateBgScope?: (scope: 'minimal' | 'all') => void;
    isSidebarGlass?: boolean;
    onToggleSidebarGlass?: () => void;
    textColorMode?: 'white' | 'black';
    onSetTextColorMode?: (mode: 'white' | 'black') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ 
    isVisionEnabled, 
    setIsVisionEnabled, 
    isGoalWidgetOpen,
    onToggleGoalWidget,
    isObjectiveWidgetOpen,
    onToggleObjectiveWidget,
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
    customBackground,
    onUpdateCustomBackground,
    bgOpacity,
    onUpdateBgOpacity,
    bgScope = 'all',
    onUpdateBgScope,
    isSidebarGlass = true,
    onToggleSidebarGlass,
    textColorMode = 'white',
    onSetTextColorMode
}) => {
    const isBlackText = textColorMode === 'black';
    const [baseline, setBaseline] = useState(stats.baselineDailyGoal / 60);
    const [target, setTarget] = useState(stats.dreamGoalSeconds / 60);
    const [rate, setRate] = useState<0.01 | 0.015 | 0.02>(stats.growthRate || 0.01);
    const [hasChanges, setHasChanges] = useState(false);
    const [newProcess, setNewProcess] = useState('');
    const [zoomFactor, setZoomFactor] = useState<number>(() => {
        if (typeof window !== 'undefined' && window.electronAPI?.getZoomFactor) {
            return window.electronAPI.getZoomFactor();
        }
        return 1.0;
    });

    // AI & Voice Settings State
    const [apiKey, setApiKey] = useState(getCohereApiKey());
    const [isEditingKey, setIsEditingKey] = useState(false);
    const [keySavedToast, setKeySavedToast] = useState(false);
    const [availableVoices, setAvailableVoices] = useState<{ id: string; name: string }[]>([]);
    const [selectedVoice, setSelectedVoice] = useState<string>(() => {
        const saved = localStorage.getItem('zenith_zeincy_voice');
        if (saved && (saved.startsWith('google_') || saved.includes('Google'))) return saved;
        return 'google_uk_female';
    });
    const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(() => {
        return localStorage.getItem('zenith_zeincy_voice_enabled') !== 'false';
    });
    const [killFeedback, setKillFeedback] = useState<string | null>(null);

    // Background Image State & Handlers
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isProcessingImg, setIsProcessingImg] = useState(false);
    const [bgFeedback, setBgFeedback] = useState<string | null>(null);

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
            setBgFeedback('Wallpaper set from PC!');
            setTimeout(() => setBgFeedback(null), 3000);
        } catch (err) {
            console.error('Failed to process custom background image:', err);
            setBgFeedback('Failed to load image. Please try another image.');
        } finally {
            setIsProcessingImg(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleResetBackground = () => {
        onUpdateCustomBackground?.(null);
        setBgFeedback('Reset to default Zenith wallpaper.');
        setTimeout(() => setBgFeedback(null), 3000);
    };

    useEffect(() => {
        const updateVoices = () => {
            const voices = getAvailableVoices();
            setAvailableVoices(voices);
        };
        updateVoices();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.onvoiceschanged = updateVoices;
        }
    }, []);

    const handleSaveKey = () => {
        setCohereApiKey(apiKey);
        setIsEditingKey(false);
        setKeySavedToast(true);
        setTimeout(() => setKeySavedToast(false), 2000);
    };

    const handleVoiceToggle = () => {
        const next = !isVoiceEnabled;
        setIsVoiceEnabled(next);
        localStorage.setItem('zenith_zeincy_voice_enabled', next ? 'true' : 'false');
    };

    const handleVoiceChange = (v: string) => {
        setSelectedVoice(v);
        localStorage.setItem('zenith_zeincy_voice', v);
    };

    const handleKillDistractions = async () => {
        if (typeof window !== 'undefined' && window.electronAPI?.getActiveWindow) {
            const win = await window.electronAPI.getActiveWindow();
            if (win && win.owner?.processId) {
                await window.electronAPI.killProcess(win.owner.processId);
                setKillFeedback(`Terminated: ${win.owner?.name || 'Active App'}`);
                setTimeout(() => setKillFeedback(null), 3000);
            } else {
                setKillFeedback('No active window to terminate');
                setTimeout(() => setKillFeedback(null), 2500);
            }
        }
    };

    React.useEffect(() => {
        const updateZoom = () => {
            if (window.electronAPI?.getZoomFactor) {
                setZoomFactor(window.electronAPI.getZoomFactor());
            }
        };
        updateZoom();
        window.addEventListener('resize', updateZoom);
        window.addEventListener('keydown', updateZoom);
        window.addEventListener('keyup', updateZoom);
        return () => {
            window.removeEventListener('resize', updateZoom);
            window.removeEventListener('keydown', updateZoom);
            window.removeEventListener('keyup', updateZoom);
        };
    }, []);

    const handleAddProcess = () => {
        if (!newProcess.trim()) return;
        const processName = newProcess.toLowerCase().trim();
        if (!blockedApps.find(app => app.name === processName)) {
            const newApp: BlockedApp = {
                id: `custom-${Math.random().toString(36).substr(2, 5)}`,
                name: processName,
                icon: 'AlertTriangle',
                tier: 'SOFT',
                limit: 30,
                used: 0,
                weekStartDate: Date.now(),
                isLocked: true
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

    const handleChange = (setter: any, value: any) => {
        setter(value);
        setHasChanges(true);
    };

    const currentGoalPreview = baseline * 60;
    const projectedNext = currentGoalPreview * (1 + rate);

    return (
        <div className="w-full h-full text-white px-4 md:px-6 pt-2 pb-16 overflow-y-auto no-scrollbar scroll-smooth flex flex-col font-sans space-y-6">
            {/* 🌿 MINIMALIST TOP CONTROLS BAR */}
            <div className="w-full shrink-0 flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-white/10">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-white/[0.04] border border-white/10 rounded-xl flex items-center justify-center text-blue-400">
                        <Settings2 size={20} />
                    </div>
                    <h2 className="text-lg md:text-xl font-extrabold tracking-tight text-white">
                        Settings & Preferences
                    </h2>
                </div>
            </div>

            {/* MAIN SETTINGS GRID */}
            <div className="w-full max-w-5xl mx-auto space-y-6">

                {/* 1. DESKTOP WIDGETS SECTION */}
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl md:rounded-3xl p-6 space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                        <Layout size={18} className="text-blue-400" />
                        <div>
                            <h3 className="text-sm font-bold text-white tracking-wide">Desktop Floating Widgets</h3>
                            <p className="text-xs text-gray-400">Pop out real-time widgets for quick desktop tracking.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        {[
                            { id: 'goal', name: 'Focus Goal Widget', desc: 'Real-time focus progress', icon: Layout, isOpen: isGoalWidgetOpen, toggle: onToggleGoalWidget },
                            { id: 'habit', name: 'Habit Widget', desc: 'Daily protocols popout', icon: Zap, isOpen: isHabitWidgetOpen, toggle: onToggleHabitWidget }
                        ].map((widget) => (
                            <div key={widget.id} className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-gray-300">
                                        <widget.icon size={16} />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-semibold text-white">{widget.name}</h4>
                                        <p className="text-[10px] text-gray-400">{widget.desc}</p>
                                    </div>
                                </div>
                                <button
                                    onClick={widget.toggle}
                                    className={`w-11 h-6 rounded-full transition-all duration-300 relative border ${widget.isOpen ? 'bg-emerald-500 border-emerald-400' : 'bg-white/10 border-white/10'}`}
                                >
                                    <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all duration-300 shadow-sm ${widget.isOpen ? 'left-[22px]' : 'left-0.5'}`} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                {/* 2. DISPLAY & ACCESSIBILITY */}
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl md:rounded-3xl p-6 space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                        <Maximize2 size={18} className="text-emerald-400" />
                        <div>
                            <h3 className="text-sm font-bold text-white tracking-wide">Display & Scale</h3>
                            <p className="text-xs text-gray-400">Adjust interface scaling and font proportions.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        {/* Interface Scale (Electron Only) */}
                        {window.electronAPI?.getZoomFactor && (
                            <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-gray-300">
                                        <Maximize2 size={16} />
                                    </div>
                                    <div>
                                        <h4 className="text-xs font-semibold text-white">Interface Scale</h4>
                                        <p className="text-[10px] font-mono text-gray-400">Scale: {Math.round(zoomFactor * 100)}%</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 font-mono text-xs">
                                    <button
                                        onClick={() => {
                                            window.electronAPI.setZoomFactor(0.69);
                                            setZoomFactor(0.69);
                                        }}
                                        className={`px-3 py-1.5 rounded-xl border font-semibold transition-all ${Math.round(zoomFactor * 100) === 69 ? 'bg-white text-black font-bold border-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                                    >
                                        69%
                                    </button>
                                    <button
                                        onClick={() => {
                                            window.electronAPI.setZoomFactor(0.76);
                                            setZoomFactor(0.76);
                                        }}
                                        className={`px-3 py-1.5 rounded-xl border font-semibold transition-all ${Math.round(zoomFactor * 100) === 76 ? 'bg-white text-black font-bold border-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                                    >
                                        76%
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Text Size Control */}
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-gray-300">
                                    <Type size={16} />
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-white">Font Size</h4>
                                    <p className="text-[10px] text-gray-400 capitalize">{textSize} size</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 font-mono text-xs">
                                {(['normal', 'large', 'xl'] as const).map((s) => (
                                    <button
                                        key={s}
                                        onClick={() => onTextSizeChange(s)}
                                        className={`px-2.5 py-1.5 rounded-xl border font-semibold capitalize transition-all ${textSize === s ? 'bg-white text-black font-bold border-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Timer Section Size Control */}
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 col-span-1 md:col-span-2">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-gray-300">
                                    <Clock size={16} />
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-white">Timer Display Size</h4>
                                    <p className="text-[10px] text-gray-400">Scale the central focus clock numbers and layout</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1.5 font-mono text-xs">
                                {([
                                    { id: 'normal', label: 'Normal' },
                                    { id: 'large', label: 'Large' },
                                    { id: 'xl', label: 'Extra Large' },
                                    { id: 'huge', label: 'Huge' }
                                ] as const).map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => onTimerSizeChange?.(item.id)}
                                        className={`px-3 py-1.5 rounded-xl border font-semibold transition-all cursor-pointer ${
                                            timerSize === item.id
                                                ? 'bg-white text-black font-bold border-white shadow-sm'
                                                : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                                        }`}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* 3. APP WALLPAPER & BACKGROUND */}
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl md:rounded-3xl p-6 space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                        <Image size={18} className="text-emerald-400" />
                        <div>
                            <h3 className="text-sm font-bold text-white tracking-wide">App Wallpaper & Background</h3>
                            <p className="text-xs text-gray-400">Choose any custom background image from your PC to display across the app.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-2">
                        {/* Left: Wallpaper Preview */}
                        <div className="md:col-span-5 flex flex-col gap-2">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 font-semibold">Active Preview</span>
                            <div className="relative h-44 w-full rounded-2xl overflow-hidden border border-white/10 bg-black/60 shadow-inner group">
                                <img
                                    src={customBackground || minimalBg}
                                    alt="Active Background"
                                    className="w-full h-full object-cover transition-opacity duration-300"
                                    style={{ opacity: bgOpacity ?? 0.4 }}
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] font-mono">
                                    <span className="px-2 py-0.5 rounded-full bg-black/60 border border-white/15 text-zinc-200">
                                        {customBackground ? 'Custom PC Image' : 'Default Zenith Wallpaper'}
                                    </span>
                                    <span className="text-zinc-400">
                                        {Math.round((bgOpacity ?? 0.4) * 100)}% Opacity
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Right: Controls & Options */}
                        <div className="md:col-span-7 flex flex-col justify-between gap-4">
                            {/* Actions: Upload & Reset */}
                            <div className="space-y-2">
                                <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 font-semibold">Image Source</span>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileChange}
                                    accept="image/*"
                                    className="hidden"
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isProcessingImg}
                                        className="px-4 py-2.5 bg-white hover:bg-zinc-200 text-black text-xs font-semibold rounded-xl flex items-center gap-2 transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
                                    >
                                        <Upload size={14} />
                                        <span>{isProcessingImg ? 'Processing Image...' : 'Choose Image from PC'}</span>
                                    </button>

                                    {customBackground && (
                                        <button
                                            onClick={handleResetBackground}
                                            className="px-3.5 py-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-zinc-300 hover:text-white text-xs font-medium rounded-xl flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                                            title="Reset back to default Zenith circuit wallpaper"
                                        >
                                            <RotateCcw size={13} />
                                            <span>Reset to Default</span>
                                        </button>
                                    )}
                                </div>
                                {bgFeedback && (
                                    <p className="text-[11px] text-emerald-400 flex items-center gap-1.5 pt-1 animate-fadeIn">
                                        <Check size={12} />
                                        <span>{bgFeedback}</span>
                                    </p>
                                )}
                            </div>

                            {/* Display Scope: Everywhere vs Focus Mode Only */}
                            <div className="space-y-1.5">
                                <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 font-semibold">Display Scope</span>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => onUpdateBgScope?.('all')}
                                        className={`py-2 px-3 rounded-xl border text-xs font-medium transition-all ${
                                            bgScope === 'all'
                                                ? 'bg-white text-black font-semibold border-white'
                                                : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white'
                                        }`}
                                    >
                                        Everywhere (All Screens)
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onUpdateBgScope?.('minimal')}
                                        className={`py-2 px-3 rounded-xl border text-xs font-medium transition-all ${
                                            bgScope === 'minimal'
                                                ? 'bg-white text-black font-semibold border-white'
                                                : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white'
                                        }`}
                                    >
                                        Focus Mode Only (Minimal View)
                                    </button>
                                </div>
                            </div>

                            {/* Opacity Selection */}
                            <div className="space-y-1.5">
                                <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 font-semibold">Background Opacity</span>
                                <div className="flex items-center gap-2">
                                    {[0.2, 0.4, 0.6, 0.8].map((op) => (
                                        <button
                                            key={op}
                                            onClick={() => onUpdateBgOpacity?.(op)}
                                            className={`flex-1 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                                                (bgOpacity ?? 0.4) === op
                                                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-bold'
                                                    : 'bg-white/[0.03] border-white/10 text-gray-400 hover:text-white'
                                            }`}
                                        >
                                            {Math.round(op * 100)}%
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Visual Sync & Styling Options */}
                    <div className="pt-4 mt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Sidebar Glassmorphism Toggle */}
                        <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition-all">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-white/5 border border-white/10">
                                    <Sparkles size={16} className={isSidebarGlass ? 'text-white' : 'text-gray-500'} />
                                </div>
                                <div>
                                    <div className="text-xs font-semibold text-white">Sidebar Glassmorphism</div>
                                    <div className="text-[11px] text-gray-400">Frosted translucent blur showing wallpaper underneath</div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={onToggleSidebarGlass}
                                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                    isSidebarGlass ? 'bg-white' : 'bg-white/20'
                                }`}
                            >
                                <span
                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-lg ring-0 transition duration-200 ease-in-out ${
                                        isSidebarGlass ? 'translate-x-5 bg-black' : 'translate-x-0 bg-white'
                                    }`}
                                />
                            </button>
                        </div>

                        {/* Text & Font Contrast (Wallpaper Sync) */}
                        <div className="flex flex-col justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition-all gap-2.5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 rounded-lg bg-white/5 border border-white/10">
                                        <Type size={16} className={isBlackText ? 'text-zinc-300' : 'text-white'} />
                                    </div>
                                    <div>
                                        <div className="text-xs font-semibold text-white">Font & Text Contrast</div>
                                        <div className="text-[11px] text-gray-400">Sync text color with your wallpaper theme</div>
                                    </div>
                                </div>
                                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                                    isBlackText 
                                        ? 'bg-zinc-800 text-zinc-200 border-zinc-700' 
                                        : 'bg-white/10 text-white border-white/20'
                                }`}>
                                    {isBlackText ? 'Black Text Mode' : 'White Text Mode'}
                                </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 pt-0.5">
                                <button
                                    type="button"
                                    onClick={() => onSetTextColorMode?.('white')}
                                    className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                        !isBlackText
                                            ? 'bg-white text-black font-bold border-white shadow-sm'
                                            : 'bg-white/[0.04] border-white/10 text-gray-400 hover:text-white'
                                    }`}
                                >
                                    <span className="w-2.5 h-2.5 rounded-full bg-white border border-black/20" />
                                    <span>White Text (Dark BG)</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onSetTextColorMode?.('black')}
                                    className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                        isBlackText
                                            ? 'bg-zinc-900 text-white font-bold border-zinc-700 shadow-sm'
                                            : 'bg-white/[0.04] border-white/10 text-gray-400 hover:text-white'
                                    }`}
                                >
                                    <span className="w-2.5 h-2.5 rounded-full bg-black border border-white/30" />
                                    <span>Black Text (Light BG)</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 4. ZEINCY AI & VOICE STRATEGY */}
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl md:rounded-3xl p-6 space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                        <Bot size={18} className="text-cyan-400" />
                        <div>
                            <h3 className="text-sm font-bold text-white tracking-wide">ZEINCY AI & Voice Strategist</h3>
                            <p className="text-xs text-gray-400">Configure AI engine token, speech synthesis voices, and distraction kill protocols.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        {/* Cohere API Key */}
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Key size={15} className="text-amber-400" />
                                    <h4 className="text-xs font-semibold text-white">Cohere API Key</h4>
                                </div>
                                <button
                                    onClick={() => setIsEditingKey(!isEditingKey)}
                                    className="text-[10px] font-mono text-cyan-400 hover:underline uppercase font-bold"
                                >
                                    {isEditingKey ? 'Cancel' : 'Change Key'}
                                </button>
                            </div>

                            {isEditingKey ? (
                                <div className="flex gap-2">
                                    <input
                                        type="password"
                                        value={apiKey}
                                        onChange={(e) => setApiKey(e.target.value)}
                                        placeholder="Enter Cohere API Key..."
                                        className="flex-1 bg-black/60 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono outline-none focus:border-white/40"
                                    />
                                    <button
                                        onClick={handleSaveKey}
                                        className="px-3.5 py-2 bg-white text-black font-bold text-xs rounded-xl hover:bg-gray-200 transition-all font-mono"
                                    >
                                        Save
                                    </button>
                                </div>
                            ) : (
                                <div className="flex items-center justify-between bg-black/40 px-3 py-2 rounded-xl border border-white/5">
                                    <p className="text-xs font-mono text-gray-400 truncate">
                                        {apiKey ? `••••••••••••••••${apiKey.slice(-6)}` : 'Default Engine Key'}
                                    </p>
                                    {keySavedToast && (
                                        <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                                            <Check size={12} /> Saved
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Voice Profile Selector */}
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex flex-col justify-between space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Volume2 size={15} className="text-cyan-400" />
                                    <h4 className="text-xs font-semibold text-white">Voice Synthesis Profile</h4>
                                </div>
                                <span className="text-[10px] font-mono text-gray-400 uppercase">TTS Engine</span>
                            </div>

                            <select
                                value={selectedVoice}
                                onChange={(e) => handleVoiceChange(e.target.value)}
                                className="bg-black/60 border border-white/15 hover:border-white/30 text-gray-200 text-xs font-mono rounded-xl px-3 py-2.5 outline-none cursor-pointer w-full truncate transition-colors"
                            >
                                {availableVoices.map((voice) => (
                                    <option key={voice.id} value={voice.id} className="bg-neutral-900 text-white font-mono">
                                        {voice.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Voice Speech Toggle */}
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-gray-300">
                                    {isVoiceEnabled ? <Volume2 size={16} className="text-emerald-400" /> : <VolumeX size={16} className="text-gray-500" />}
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-white">AI Voice Output</h4>
                                    <p className="text-[10px] text-gray-400">{isVoiceEnabled ? 'Speaks AI responses aloud' : 'Speech muted (text-only)'}</p>
                                </div>
                            </div>

                            <button
                                onClick={handleVoiceToggle}
                                className={`w-11 h-6 rounded-full transition-all duration-300 relative border ${isVoiceEnabled ? 'bg-emerald-500 border-emerald-400' : 'bg-white/10 border-white/10'}`}
                            >
                                <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all duration-300 shadow-sm ${isVoiceEnabled ? 'left-[22px]' : 'left-0.5'}`} />
                            </button>
                        </div>

                        {/* Emergency Distraction Killer */}
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                                    <ShieldAlert size={16} />
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-white">Kill Distraction Process</h4>
                                    <p className="text-[10px] text-gray-400">{killFeedback || 'Terminate current active window app'}</p>
                                </div>
                            </div>

                            <button
                                onClick={handleKillDistractions}
                                className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5"
                            >
                                <ShieldAlert size={13} /> Kill Active
                            </button>
                        </div>
                    </div>
                </div>

                {/* 4. CORE & SURVEILLANCE SYSTEMS */}
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl md:rounded-3xl p-6 space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                        <Shield size={18} className="text-purple-400" />
                        <div>
                            <h3 className="text-sm font-bold text-white tracking-wide">Core Systems</h3>
                            <p className="text-xs text-gray-400">Manage retinal focus guard and system cache.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between">
                            <div>
                                <h4 className="text-xs font-semibold text-white">Retinal Surveillance</h4>
                                <p className="text-[10px] text-gray-400">AI Presence Detection: {isVisionEnabled ? 'Active (XP x1.5)' : 'Offline'}</p>
                            </div>

                            <button
                                onClick={() => setIsVisionEnabled(!isVisionEnabled)}
                                className={`w-11 h-6 rounded-full transition-all duration-300 relative border ${isVisionEnabled ? 'bg-emerald-500 border-emerald-400' : 'bg-white/10 border-white/10'}`}
                            >
                                <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all duration-300 shadow-sm ${isVisionEnabled ? 'left-[22px]' : 'left-0.5'}`} />
                            </button>
                        </div>

                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between">
                            <div>
                                <h4 className="text-xs font-semibold text-rose-300">Purge Local Cache</h4>
                                <p className="text-[10px] text-gray-400">Reset all app settings to default</p>
                            </div>

                            <button
                                onClick={() => { if (confirm('Purge local cache? This will reset local settings.')) { localStorage.clear(); window.location.reload(); } }}
                                className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5"
                            >
                                <RefreshCw size={13} /> Purge
                            </button>
                        </div>
                    </div>
                </div>

                {/* 4. GUARDIAN PROTOCOL (APP BLOCKER) */}
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl md:rounded-3xl p-6 space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-white/10">
                        <div className="flex items-center gap-3">
                            <Shield size={18} className="text-rose-400" />
                            <div>
                                <h3 className="text-sm font-bold text-white tracking-wide">Guardian Protocol</h3>
                                <p className="text-xs text-gray-400">Terminate distracting desktop applications during focus sessions.</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                        <input
                            type="text"
                            value={newProcess}
                            onChange={(e) => setNewProcess(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddProcess()}
                            placeholder="Add app process name (e.g. chrome, steam)..."
                            className="bg-black/40 border border-white/10 px-4 py-2.5 text-xs text-white rounded-xl flex-1 outline-none focus:border-white/30 font-mono"
                        />
                        <button 
                            onClick={handleAddProcess} 
                            className="px-4 bg-white text-black font-bold text-xs rounded-xl hover:bg-gray-200 transition-all flex items-center gap-1.5"
                        >
                            <Plus size={15} /> Add
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                        {blockedApps.map(app => {
                            const isLocked = app.isLocked;
                            const usedVal = app.used || 0;
                            const limitVal = app.limit || 1;
                            const usedPercent = Math.min(100, (usedVal / limitVal) * 100);

                            return (
                                <div key={app.id} className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-rose-300">
                                                <Shield size={16} />
                                            </div>
                                            <div>
                                                <span className="text-xs font-semibold text-white uppercase tracking-wider block">{app.name}</span>
                                                {isLocked && (
                                                    <span className="text-[10px] text-gray-400 flex items-center gap-1">
                                                        <Lock size={9} /> Daily Limit
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <select
                                                value={app.limit}
                                                disabled={isLocked}
                                                onChange={(e) => {
                                                    const limit = parseInt(e.target.value);
                                                    onUpdateBlockedApps(blockedApps.map(a =>
                                                        a.id === app.id ? { ...a, limit, weekStartDate: Date.now(), isLocked: true, used: 0 } : a
                                                    ));
                                                }}
                                                className={`bg-black/50 border border-white/10 text-white text-xs py-1 px-2 rounded-xl outline-none font-mono ${isLocked ? 'opacity-50 cursor-not-allowed' : 'hover:border-white/30 cursor-pointer'}`}
                                            >
                                                <option value={15}>15m</option>
                                                <option value={30}>30m</option>
                                                <option value={45}>45m</option>
                                                <option value={60}>1h</option>
                                                <option value={90}>1.5h</option>
                                                <option value={120}>2h</option>
                                            </select>

                                            {!isLocked && (
                                                <button
                                                    onClick={() => handleRemoveProcess(app.id)}
                                                    className="p-1 text-gray-400 hover:text-rose-400 rounded-lg transition-colors"
                                                >
                                                    <X size={14} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <div className="flex justify-between text-[10px] font-mono text-gray-400">
                                            <span>Used: {Math.floor(usedVal)}m</span>
                                            <span>Limit: {limitVal}m</span>
                                        </div>
                                        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-rose-400 rounded-full transition-all duration-300"
                                                style={{ width: `${usedPercent}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* 5. PROGRESSIVE GROWTH SETTINGS */}
                <div className="bg-white/[0.02] border border-white/10 rounded-2xl md:rounded-3xl p-6 space-y-6">
                    <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                        <TrendingUp size={18} className="text-amber-400" />
                        <div>
                            <h3 className="text-sm font-bold text-white tracking-wide">Progressive Target Growth</h3>
                            <p className="text-xs text-gray-400">Configure daily focus targets and progressive velocity.</p>
                        </div>
                    </div>

                    <div className="space-y-6">
                        {/* Range Sliders */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-mono text-gray-300">
                                    <span>Baseline Daily Goal</span>
                                    <span className="font-bold text-white">{baseline}m</span>
                                </div>
                                <input
                                    type="range"
                                    min="15"
                                    max="480"
                                    step="15"
                                    value={baseline}
                                    onChange={(e) => handleChange(setBaseline, parseInt(e.target.value))}
                                    className="w-full accent-white h-1.5 bg-white/10 rounded-lg cursor-pointer"
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between text-xs font-mono text-gray-300">
                                    <span>Target Goal</span>
                                    <span className="font-bold text-white">{target}m</span>
                                </div>
                                <input
                                    type="range"
                                    min={baseline}
                                    max="720"
                                    step="15"
                                    value={target}
                                    onChange={(e) => handleChange(setTarget, parseInt(e.target.value))}
                                    className="w-full accent-white h-1.5 bg-white/10 rounded-lg cursor-pointer"
                                />
                            </div>
                        </div>

                        {/* Growth Rate Selection */}
                        <div className="space-y-2">
                            <label className="block text-xs font-mono text-gray-300">Growth Velocity Rate</label>
                            <div className="grid grid-cols-3 gap-3">
                                {[0.01, 0.015, 0.02].map((r) => (
                                    <button
                                        key={r}
                                        onClick={() => handleChange(setRate, r)}
                                        className={`py-2.5 rounded-xl border text-center transition-all text-xs font-mono font-bold ${rate === r ? 'bg-white text-black border-white' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                                    >
                                        {(r * 100).toFixed(1)}% / day
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Projection Box */}
                        <div className="p-4 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-between">
                            <div className="flex flex-col">
                                <span className="text-[10px] text-gray-400 font-mono uppercase">Current Target</span>
                                <span className="text-base font-mono font-bold text-gray-200">{(currentGoalPreview / 3600).toFixed(1)}h</span>
                            </div>
                            <ArrowRight size={16} className="text-gray-500" />
                            <div className="flex flex-col items-end">
                                <span className="text-[10px] text-gray-400 font-mono uppercase">Next Projection</span>
                                <span className="text-base font-mono font-bold text-emerald-400">{(projectedNext / 3600).toFixed(1)}h</span>
                            </div>
                        </div>

                        {/* Save Button */}
                        <button
                            onClick={handleSaveGrowth}
                            disabled={!hasChanges}
                            className="w-full bg-white hover:bg-gray-200 text-black font-bold uppercase tracking-wider py-3 rounded-2xl transition-all flex items-center justify-center gap-2 text-xs font-mono disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Save size={15} /> Save Settings
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
};
