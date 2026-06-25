import React, { useState } from 'react';
import { UserStats, BlockedApp } from '../types';
import { Settings2, TrendingUp, AlertTriangle, ArrowRight, Save, Shield, Plus, X, Lock, Layout, Target, Zap, Maximize2, Type } from 'lucide-react';
import { calculateNextGoal } from '../utils/growth';
import { saveStats } from '../utils/storage';
import { BLOCKED_APPS } from '../constants'; // Import default structure generator/cleaner?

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
                limit: 30, // Default 30m Weekly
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

    const handleUpdateLimit = (appId: string, limit: number) => {
        onUpdateBlockedApps(blockedApps.map(app =>
            app.id === appId ? { ...app, limit, weekStartDate: Date.now(), isLocked: true, used: 0 } : app
        ));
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
        <div className="w-full h-full overflow-y-auto">
            <div className="max-w-2xl mx-auto w-full pt-12 animate-fadeIn pb-20">
                {/* Header */}
                <div className="flex flex-col items-center mb-12 text-center">
                    <div className="w-16 h-16 bg-[#0a0a0a] border border-[#1a1a1a] rounded-full flex items-center justify-center mb-6 shadow-2xl">
                        <Settings2 size={32} className="text-gray-500" />
                    </div>
                    <h2 className="text-2xl font-black uppercase tracking-tighter italic text-white mb-2">System Configuration</h2>
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">Global Parameters & Growth Protocols</p>
                </div>

                <div className="space-y-8">
                    {/* Widgets Section - Moved to top for visibility */}
                    <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-8">
                        <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-6 flex items-center gap-2">
                            <Layout size={14} className="text-neon" /> Widgets
                        </h3>
                        <div className="grid grid-cols-1 gap-4">
                            {[
                                { id: 'goal', name: 'Focus Goal Widget', desc: 'Real-time focus progress tracking', icon: Layout, isOpen: isGoalWidgetOpen, toggle: onToggleGoalWidget },
                                { id: 'objective', name: 'Objective Widget', desc: 'Active mission & target visualization', icon: Target, isOpen: isObjectiveWidgetOpen, toggle: onToggleObjectiveWidget },
                                { id: 'habit', name: 'Habit Engine Widget', desc: 'Active protocols & daily tracking', icon: Zap, isOpen: isHabitWidgetOpen, toggle: onToggleHabitWidget }
                            ].map((widget) => (
                                <div key={widget.id} className="flex items-center justify-between p-4 bg-black/40 border border-[#1a1a1a] hover:border-white/10 transition-all">
                                    <div className="flex items-center gap-4">
                                        <div className={`p-3 rounded-lg border ${widget.isOpen ? 'bg-neon/10 border-neon text-neon' : 'bg-white/5 border-white/5 text-gray-500'}`}>
                                            <widget.icon size={18} />
                                        </div>
                                        <div>
                                            <h4 className="text-[11px] font-black text-white uppercase tracking-wider">{widget.name}</h4>
                                            <p className="text-[9px] text-gray-500 uppercase tracking-widest">{widget.desc}</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={widget.toggle}
                                        className={`relative w-12 h-6 rounded-full transition-all duration-300 ${widget.isOpen ? 'bg-neon shadow-[0_0_15px_#a3e635]' : 'bg-gray-800'}`}
                                    >
                                        <div className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full transition-all duration-300 ${widget.isOpen ? 'left-7' : 'left-1'}`} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Core Systems */}
                    <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-8">
                        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                            <Shield size={14} /> Core Systems
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <button
                                onClick={() => setIsVisionEnabled(!isVisionEnabled)}
                                className={`p-6 border flex flex-col items-center gap-3 transition-all ${isVisionEnabled ? 'border-neon bg-neon/5 text-white' : 'border-[#1a1a1a] text-gray-600 hover:border-white/20'}`}
                            >
                                <div className={`w-3 h-3 rounded-full ${isVisionEnabled ? 'bg-neon shadow-[0_0_10px_#a3e635]' : 'bg-red-900'}`} />
                                <span className="text-[10px] font-black tracking-[0.2em] uppercase text-center">Surveillance: {isVisionEnabled ? 'ACTIVE' : 'OFFLINE'}</span>
                            </button>
                            <button
                                onClick={() => { if (confirm('Factory Reset? This cannot be undone.')) { localStorage.clear(); window.location.reload(); } }}
                                className="p-6 border border-red-900/30 text-red-500 hover:bg-red-900/10 flex flex-col items-center gap-3 transition-all col-span-2"
                            >
                                <AlertTriangle size={14} />
                                <span className="text-[10px] font-black tracking-[0.2em] uppercase text-center">Purge Cache</span>
                            </button>
                        </div>
                    </div>


                    {/* Display & Accessibility Settings */}
                    <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-8">
                        <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-2 flex items-center gap-2">
                            <Maximize2 size={14} className="text-neon" /> Display & Accessibility
                        </h3>
                        <p className="text-xs text-gray-500 mb-6">
                            Customize your workspace layout scale and typography parameters.
                        </p>

                        <div className="space-y-4">
                            {/* Interface Scale (Electron Only) */}
                            {window.electronAPI?.getZoomFactor && (
                                <div className="flex items-center justify-between p-4 bg-black/40 border border-[#1a1a1a] hover:border-white/5 transition-all">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 rounded-lg border bg-white/5 border-white/5 text-gray-400">
                                            <Maximize2 size={18} />
                                        </div>
                                        <div>
                                            <h4 className="text-[11px] font-black text-white uppercase tracking-wider">Interface Scale</h4>
                                            <p className="text-[9px] text-gray-500 uppercase tracking-widest font-mono">Current: {Math.round(zoomFactor * 100)}%</p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                window.electronAPI.setZoomFactor(0.69);
                                                setZoomFactor(0.69);
                                            }}
                                            className={`px-4 py-2 border transition-all text-[10px] font-black uppercase tracking-[0.2em] rounded-sm ${Math.round(zoomFactor * 100) === 69 ? 'border-neon bg-neon text-black font-bold shadow-[0_0_15px_rgba(163,230,53,0.3)]' : 'border-white/10 text-gray-400 hover:border-white/20 hover:text-white'}`}
                                        >
                                            69%
                                        </button>
                                        <button
                                            onClick={() => {
                                                window.electronAPI.setZoomFactor(0.76);
                                                setZoomFactor(0.76);
                                            }}
                                            className={`px-4 py-2 border transition-all text-[10px] font-black uppercase tracking-[0.2em] rounded-sm ${Math.round(zoomFactor * 100) === 76 ? 'border-neon bg-neon text-black font-bold shadow-[0_0_15px_rgba(163,230,53,0.3)]' : 'border-white/10 text-gray-400 hover:border-white/20 hover:text-white'}`}
                                        >
                                            76%
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Text Size Control */}
                            <div className="flex items-center justify-between p-4 bg-black/40 border border-[#1a1a1a] hover:border-white/5 transition-all">
                                <div className="flex items-center gap-4">
                                    <div className="p-3 rounded-lg border bg-white/5 border-white/5 text-gray-400">
                                        <Type size={18} />
                                    </div>
                                    <div>
                                        <h4 className="text-[11px] font-black text-white uppercase tracking-wider">Typography Scale</h4>
                                        <p className="text-[9px] text-gray-500 uppercase tracking-widest font-mono">Current: {textSize === 'normal' ? 'Normal' : textSize === 'large' ? 'Large' : 'Extra Large'}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => onTextSizeChange('normal')}
                                        className={`px-3 py-1.5 border transition-all text-[9px] font-black uppercase tracking-[0.2em] rounded-sm ${textSize === 'normal' ? 'border-neon bg-neon text-black font-bold shadow-[0_0_15px_rgba(163,230,53,0.3)]' : 'border-white/10 text-gray-400 hover:border-white/20 hover:text-white'}`}
                                    >
                                        Normal
                                    </button>
                                    <button
                                        onClick={() => onTextSizeChange('large')}
                                        className={`px-3 py-1.5 border transition-all text-[9px] font-black uppercase tracking-[0.2em] rounded-sm ${textSize === 'large' ? 'border-neon bg-neon text-black font-bold shadow-[0_0_15px_rgba(163,230,53,0.3)]' : 'border-white/10 text-gray-400 hover:border-white/20 hover:text-white'}`}
                                    >
                                        Large
                                    </button>
                                    <button
                                        onClick={() => onTextSizeChange('xl')}
                                        className={`px-3 py-1.5 border transition-all text-[9px] font-black uppercase tracking-[0.2em] rounded-sm ${textSize === 'xl' ? 'border-neon bg-neon text-black font-bold shadow-[0_0_15px_rgba(163,230,53,0.3)]' : 'border-white/10 text-gray-400 hover:border-white/20 hover:text-white'}`}
                                    >
                                        XL
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>


                    {/* Guardian Protocol Config */}
                    <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-8">
                        <h3 className="text-sm font-bold text-red-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                            <Shield size={14} /> Guardian Protocol
                        </h3>
                        <p className="text-xs text-gray-500 mb-6">
                            Active countermeasures will terminate these processes during Focus Sessions.
                            <br /><span className="text-[10px] opacity-50">*Configuring limits coming in v2*</span>
                        </p>

                        <div className="flex gap-2 mb-6">
                            <input
                                type="text"
                                value={newProcess}
                                onChange={(e) => setNewProcess(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleAddProcess()}
                                placeholder="Add process keyword (e.g., steam)"
                                className="bg-black border border-white/10 px-4 py-3 text-xs text-white uppercase tracking-widest flex-1 outline-none focus:border-red-500 transition-colors placeholder:text-gray-700"
                            />
                            <button onClick={handleAddProcess} className="px-4 border border-white/10 hover:bg-white hover:text-black transition-all flex items-center justify-center">
                                <Plus size={16} />
                            </button>
                        </div>

                        <div className="flex flex-col gap-3">
                            {blockedApps.map(app => {
                                const isLocked = app.isLocked;
                                // Reset happens the next day
                                const unlockDateObj = app.weekStartDate ? new Date(app.weekStartDate + 24 * 60 * 60 * 1000) : null;
                                const unlockDate = unlockDateObj ? unlockDateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : null;

                                const usedVal = app.used || 0;
                                const limitVal = app.limit || 1;
                                const usedPercent = Math.min(100, (usedVal / limitVal) * 100);

                                return (
                                    <div key={app.id} className="p-6 bg-red-900/10 border border-red-500/20 rounded-lg flex flex-col gap-4">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <div className="w-10 h-10 bg-red-900/20 rounded-lg flex items-center justify-center border border-red-500/30">
                                                    <Shield size={20} className="text-red-500" />
                                                </div>
                                                <div>
                                                    <span className="text-sm text-red-100 font-bold uppercase tracking-wider block mb-1">{app.name}</span>
                                                    {isLocked && (
                                                        <span className="text-[10px] text-red-500/80 font-bold uppercase tracking-widest flex items-center gap-1.5">
                                                            <Lock size={10} /> Locked until tomorrow
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-6">
                                                <div className="flex flex-col items-end gap-1">
                                                    <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Daily Limit</span>
                                                    <div className="relative group">
                                                        <select
                                                            value={app.limit}
                                                            disabled={isLocked}
                                                            onChange={(e) => {
                                                                const limit = parseInt(e.target.value);
                                                                if (confirm(`Set daily limit to ${limit}m? This controls your access for today and CANNOT be changed once locked.`)) {
                                                                    onUpdateBlockedApps(blockedApps.map(a =>
                                                                        a.id === app.id ? { ...a, limit, weekStartDate: Date.now(), isLocked: true, used: 0 } : a
                                                                    ));
                                                                }
                                                            }}
                                                            className={`bg-black border border-white/10 text-white text-xs py-1.5 px-2 rounded uppercase font-mono font-bold outline-none focus:border-neon ${isLocked ? 'opacity-50 cursor-not-allowed pr-8 appearance-none' : 'hover:border-white/30 cursor-pointer'}`}
                                                        >
                                                            <option value={15}>15m</option>
                                                            <option value={30}>30m</option>
                                                            <option value={45}>45m</option>
                                                            <option value={60}>1h</option>
                                                            <option value={90}>1.5h</option>
                                                            <option value={120}>2h</option>
                                                            <option value={180}>3h</option>
                                                            <option value={300}>5h</option>
                                                        </select>
                                                        {isLocked && <Lock size={10} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />}
                                                    </div>
                                                </div>
                                                {!isLocked && (
                                                    <button
                                                        onClick={() => handleRemoveProcess(app.id)}
                                                        className="w-8 h-8 flex items-center justify-center rounded hover:bg-white/10 text-gray-500 hover:text-white transition-colors"
                                                    >
                                                        <X size={16} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-gray-500">
                                                <span>Used: <span className="text-white">{Math.floor(usedVal)}m</span></span>
                                                <span>Remaining: <span className={limitVal - usedVal < 10 ? 'text-red-500' : 'text-neon'}>{Math.max(0, limitVal - usedVal).toFixed(0)}m</span></span>
                                            </div>

                                            <div className="w-full h-3 bg-gray-800 rounded-full overflow-hidden relative shadow-inner">
                                                <div
                                                    className={`h-full ${usedPercent >= 100 ? 'bg-red-600' : 'bg-neon'} transition-all duration-700 ease-out relative`}
                                                    style={{ width: `${usedPercent}%` }}
                                                >
                                                    {usedPercent > 10 && (
                                                        <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] font-black text-black leading-none">{usedPercent.toFixed(0)}%</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Growth Settings */}
                    <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm p-8 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-5">
                            <TrendingUp size={120} />
                        </div>

                        <h3 className="text-sm font-bold text-white uppercase tracking-widest mb-2 flex items-center gap-2 relative z-10">
                            <TrendingUp size={14} className="text-neon" /> Progressive Growth
                        </h3>
                        <p className="text-xs text-gray-500 mb-8 max-w-lg leading-relaxed relative z-10">
                            Configure your compound growth trajectory. Adjustments to these parameters will take effect starting from the <strong className="text-white">next solar cycle</strong>. Historical data remains immutable.
                        </p>

                        <div className="space-y-8 relative z-10">
                            {/* Range Sliders */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div>
                                    <label className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">
                                        <span>Baseline Capacity</span>
                                        <span className="text-white">{baseline}m</span>
                                    </label>
                                    <input
                                        type="range"
                                        min="15"
                                        max="480"
                                        step="15"
                                        value={baseline}
                                        onChange={(e) => handleChange(setBaseline, parseInt(e.target.value))}
                                        className="w-full accent-neon h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                                <div>
                                    <label className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">
                                        <span>Dream Target</span>
                                        <span className="text-white">{target}m</span>
                                    </label>
                                    <input
                                        type="range"
                                        min={baseline}
                                        max="720"
                                        step="15"
                                        value={target}
                                        onChange={(e) => handleChange(setTarget, parseInt(e.target.value))}
                                        className="w-full accent-neon h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                            </div>

                            {/* Growth Rate Selection */}
                            <div>
                                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">Growth Velocity</label>
                                <div className="grid grid-cols-3 gap-4">
                                    {[0.01, 0.015, 0.02].map((r) => (
                                        <button
                                            key={r}
                                            onClick={() => handleChange(setRate, r)}
                                            className={`py-3 border text-center transition-all ${rate === r ? 'border-neon bg-neon text-black font-bold' : 'border-[#1a1a1a] text-gray-600 hover:border-white/30'}`}
                                        >
                                            <span className="text-xs tracking-wider">{(r * 100).toFixed(1)}%</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Projection Box */}
                            <div className="bg-black/40 border border-[#1a1a1a] p-4 flex items-center justify-between">
                                <div className="flex flex-col">
                                    <span className="text-[9px] text-gray-600 font-bold uppercase tracking-widest mb-1">Current Daily Goal</span>
                                    <span className="text-lg font-mono font-bold text-gray-400">{(currentGoalPreview / 3600).toFixed(1)}h</span>
                                </div>
                                <ArrowRight size={16} className="text-gray-700" />
                                <div className="flex flex-col items-end">
                                    <span className="text-[9px] text-gray-600 font-bold uppercase tracking-widest mb-1">Next Projection</span>
                                    <span className="text-lg font-mono font-bold text-neon">{(projectedNext / 3600).toFixed(1)}h</span>
                                </div>
                            </div>

                            {/* Save Button */}
                            <button
                                onClick={handleSaveGrowth}
                                disabled={!hasChanges}
                                className="w-full bg-white text-black font-black uppercase tracking-[0.3em] py-4 hover:bg-neon transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <Save size={16} /> Save Configuration
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
