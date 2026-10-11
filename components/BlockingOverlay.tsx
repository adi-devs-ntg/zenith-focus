import React, { useState } from 'react';
import { ShieldAlert, Shield, Lock, Play } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { TypingChallenge } from './TypingChallenge';
import { GuardianInterrogationModal } from './GuardianInterrogationModal';

export type BlockingType = 'HARD' | 'SOFT_FOCUS' | 'SOFT_UNMET' | 'SOFT_MET' | 'LIMIT_REACHED' | 'INTERROGATION';

export interface BlockingOverlayProps {
    type: BlockingType;
    appName: string;
    processId?: number;
    winTitle?: string;
    remainingQuota?: number;
    appLimit?: number;
    appUsed?: number;
    isQuotaExhausted?: boolean;
    hasCompletedAllObjectives?: boolean;
    dailyGoalMet?: boolean;
    onIgnore?: () => void;
    onStartFocus?: () => void;
    onClose?: () => void;
    onGrantAccess?: (appName: string, reminderMinutes?: number, reason?: string) => void;
    onNavigateSafeViewer?: () => void;
}

export const BlockingOverlay: React.FC<BlockingOverlayProps> = (props) => {
    if (props.type === 'INTERROGATION') {
        return (
            <GuardianInterrogationModal
                appName={props.appName}
                processId={props.processId}
                winTitle={props.winTitle}
                remainingQuota={props.remainingQuota}
                appLimit={props.appLimit}
                appUsed={props.appUsed}
                isQuotaExhausted={props.isQuotaExhausted}
                hasCompletedAllObjectives={props.hasCompletedAllObjectives}
                dailyGoalMet={props.dailyGoalMet}
                onClose={props.onClose}
                onGrantAccess={props.onGrantAccess}
                onNavigateSafeViewer={props.onNavigateSafeViewer}
            />
        );
    }

    return <StandardBlockingOverlay {...props} />;
};

const StandardBlockingOverlay: React.FC<BlockingOverlayProps> = ({ 
    type, 
    appName, 
    dailyGoalMet,
    onIgnore, 
    onStartFocus, 
    onClose 
}) => {
    const [showChallenge, setShowChallenge] = useState(false);

    const content = {
        HARD: {
            color: 'text-red-600',
            borderColor: 'border-red-600',
            icon: ShieldAlert,
            title: 'ACCESS DENIED',
            message: 'This content is permanently blocked. Zero tolerance protocol engaged.',
            subtext: 'Your future self is watching.',
            action: null
        },
        SOFT_FOCUS: {
            color: 'text-orange-500',
            borderColor: 'border-orange-500',
            icon: Lock,
            title: 'FOCUS ACTIVE',
            message: 'Mission in progress. Return to your objective, soldier.',
            subtext: 'Distractions are the enemy of discipline.',
            action: 'ACKNOWLEDGE (INTENT)'
        },
        SOFT_UNMET: {
            color: dailyGoalMet ? 'text-blue-400' : 'text-yellow-500',
            borderColor: dailyGoalMet ? 'border-blue-500' : 'border-yellow-500',
            icon: Shield,
            title: dailyGoalMet ? 'DAILY GOAL MET' : 'MISSION INCOMPLETE',
            message: dailyGoalMet ? 'Today’s focus goal is met. Maintain intentionality and standards.' : 'Your daily focus goal is not yet met. Earn your leisure.',
            subtext: dailyGoalMet ? 'Conscious execution over passive drift.' : 'A real soldier finishes the mission before resting.',
            action: dailyGoalMet ? 'PROCEED' : 'IGNORE (WEAKNESS)'
        },
        LIMIT_REACHED: {
            color: 'text-red-500',
            borderColor: 'border-red-500',
            icon: Lock,
            title: 'TIME LIMIT EXCEEDED',
            message: `You have exhausted your allocation for ${appName}.`,
            subtext: 'Discipline protects your potential.',
            action: null
        },
        SOFT_MET: {
            color: 'text-blue-400',
            borderColor: 'border-blue-400',
            icon: Shield,
            title: 'CAUTION ADVISED',
            message: 'Daily goal met. Proceed with intent, not compulsion.',
            subtext: 'Are you using this for a purpose or wasting time?',
            action: 'PROCEED'
        },
        INTERROGATION: {
            color: 'text-rose-500',
            borderColor: 'border-rose-500',
            icon: ShieldAlert,
            title: 'INTENT AUDIT',
            message: `Auditing intent for ${appName}.`,
            subtext: 'State your operational objective.',
            action: null
        }
    };

    const config = content[type] || content.HARD;
    const Icon = config.icon;

    const handleActionSuccess = () => {
        setShowChallenge(false);
        if (onIgnore) onIgnore();
    };

    const handleActionFailure = () => {
        setShowChallenge(false);
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-200">
            <AnimatePresence>
                {showChallenge && (
                    <TypingChallenge
                        onSuccess={handleActionSuccess}
                        onFailure={handleActionFailure}
                    />
                )}
            </AnimatePresence>
            <div className={`max-w-md w-full bg-[#050505] border-2 ${config.borderColor} p-8 relative overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.8)]`}>

                {/* Animated Scanline */}
                <div className="absolute inset-0 pointer-events-none opacity-20 bg-[linear-gradient(transparent_50%,rgba(0,0,0,0.5)_50%)] bg-[length:100%_4px]" />
                <div className="absolute inset-0 pointer-events-none opacity-10 bg-red-500/20 animate-pulse" />

                <div className="relative z-10 flex flex-col items-center text-center">
                    <div className={`mb-6 p-6 rounded-full border-4 ${config.borderColor} bg-black/50 shadow-[0_0_30px_currentColor] ${config.color}`}>
                        <Icon size={64} strokeWidth={2.5} />
                    </div>

                    <h2 className={`text-3xl font-black uppercase tracking-tighter mb-4 ${config.color} drop-shadow-[0_0_10px_rgba(0,0,0,0.8)]`}>
                        {config.title}
                    </h2>

                    <p className="text-white text-base font-bold uppercase tracking-widest leading-relaxed mb-8 max-w-[80%]">
                        {config.message}
                    </p>

                    <div className="w-full h-px bg-white/10 mb-8" />

                    <p className="text-xs text-gray-500 font-mono uppercase tracking-[0.2em] mb-10">
                        {config.subtext}
                    </p>

                    <div className="flex flex-col gap-4 w-full">
                        {type === 'SOFT_UNMET' && (
                            <button
                                onClick={onStartFocus}
                                className="w-full py-4 bg-white text-black font-black uppercase tracking-[0.2em] hover:bg-gray-200 transition-colors flex items-center justify-center gap-3"
                            >
                                <Play size={16} fill="currentColor" /> Start Focus Session
                            </button>
                        )}

                        {config.action && (
                            <button
                                onClick={() => {
                                    if (type === 'SOFT_FOCUS' || type === 'SOFT_UNMET') {
                                        setShowChallenge(true);
                                    } else if (onIgnore) {
                                        onIgnore();
                                    }
                                }}
                                className={`w-full py-4 bg-transparent border border-white/10 text-xs font-bold uppercase tracking-[0.2em] transition-colors ${type === 'SOFT_MET' ? 'text-blue-400 hover:border-blue-400' : 'text-gray-600 hover:text-red-500 hover:border-red-500'}`}
                            >
                                {config.action}
                            </button>
                        )}

                        {!config.action && type !== 'HARD' && onClose && (
                            <button
                                onClick={onClose}
                                className="mt-4 text-xs text-gray-600 hover:text-white uppercase tracking-widest"
                            >
                                Dismiss
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
