import React, { useState, useEffect } from 'react';
import { UserStats, BlockedApp } from '../types';
import { 
    Settings2, TrendingUp, AlertTriangle, ArrowRight, Save, Shield, 
    Plus, X, Lock, Layout, Target, Zap, Maximize2, Type, RefreshCw,
    Bot, Volume2, VolumeX, Key, ShieldAlert, Check
} from 'lucide-react';
import { saveStats } from '../utils/storage';
import { getCohereApiKey, setCohereApiKey, getAvailableVoices } from '../utils/cohere';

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
    onTextSizeChange
}) => {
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
                    </div>
                </div>

                {/* 3. ZEINCY AI & VOICE STRATEGY */}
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
