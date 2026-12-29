import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Shield, Lock, Play, Youtube, Target, ExternalLink, AlertTriangle, Clock, CheckCircle2 } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { TypingChallenge } from './TypingChallenge';
import { GuardianInterrogationModal } from './GuardianInterrogationModal';
import { PopupShell, PopupAccent, POPUP_BADGE_CLASSES, POPUP_PRIMARY_BTN_CLASSES } from './PopupShell';
import { SHARED_DISTRACTION_LIMIT_MINUTES } from '../constants';
import { usePopupSpeech } from '../hooks/usePopupSpeech';

export type BlockingType = 'HARD' | 'SOFT_FOCUS' | 'SOFT_UNMET' | 'SOFT_MET' | 'LIMIT_REACHED' | 'INTERROGATION' | 'YOUTUBE_DISTRACTION' | 'YOUTUBE_INSTRUCTION' | 'YOUTUBE_USUAL' | 'YOUTUBE_UNVERIFIED';

export interface BlockingOverlayProps {
    type: BlockingType;
    appName: string;
    processId?: number;
    winTitle?: string;
    winUrl?: string;
    distractionReason?: string;
    objectiveTitle?: string;
    remainingQuota?: number;
    appLimit?: number;
    appUsed?: number;
    isQuotaExhausted?: boolean;
    hasCompletedAllObjectives?: boolean;
    dailyGoalMet?: boolean;
    onIgnore?: () => void;
    onStartFocus?: () => void;
    onClose?: () => void;
    onAcknowledge?: () => void;
    onGrantAccess?: (appName: string, reminderMinutes?: number, reason?: string) => void;
    onNavigateSafeViewer?: () => void;
}

const openYouTubeUsualSearch = (objectiveTitle?: string) => {
    const query = objectiveTitle?.trim() || 'programming tutorial';
    const targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    if (window.electronAPI?.openExternal) {
        window.electronAPI.openExternal(targetUrl);
    } else {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
};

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

    if (props.type === 'YOUTUBE_DISTRACTION') {
        return <YouTubeDistractionCard {...props} />;
    }

    if (props.type === 'YOUTUBE_UNVERIFIED') {
        return <YouTubeUnverifiedCard {...props} />;
    }

    if (props.type === 'YOUTUBE_USUAL') {
        return <YouTubeUsualCard {...props} />;
    }

    if (props.type === 'YOUTUBE_INSTRUCTION') {
        return <YouTubeInstructionCard {...props} />;
    }

    if (props.type === 'LIMIT_REACHED' && props.appName?.toLowerCase().includes('youtube')) {
        return <YouTubeLimitExceededCard {...props} />;
    }

    return <StandardBlockingOverlay {...props} />;
};

const YouTubeInstructionCard: React.FC<BlockingOverlayProps> = ({
    objectiveTitle,
    onAcknowledge,
    onNavigateSafeViewer,
    onClose
}) => {
    usePopupSpeech(
        `YouTube focus protocol. Use YouTube for your success.${objectiveTitle ? ` Focus on ${objectiveTitle}.` : ''}`,
        true,
        `yt-inst|${objectiveTitle || ''}`
    );

    const handleAcknowledge = () => {
        onAcknowledge?.();
        onClose?.();
    };

    return (
        <PopupShell
            size="lg"
            accent="neon"
            zIndexClass="z-[9999]"
            closeOnBackdrop={false}
            showCloseButton={false}
            className="max-w-[480px] font-sans select-none"
        >
            <div className="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.neon}`}>
                        <Youtube size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-[#FF7A45]">
                                YouTube Focus Protocol
                            </span>
                            {objectiveTitle && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-200 truncate max-w-[200px]">
                                    <Target size={10} className="text-[#a3e635] shrink-0" />
                                    {objectiveTitle}
                                </span>
                            )}
                        </div>
                        <h2 className="text-base font-bold popup-title tracking-tight mt-0.5">
                            Use YouTube for Your Success
                        </h2>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
                    <p className="text-sm font-semibold text-white leading-snug">
                        Use YouTube for your work and your success.
                    </p>
                    <ul className="space-y-1.5 text-xs text-zinc-300 leading-relaxed">
                        <li className="flex items-start gap-2">
                            <CheckCircle2 size={14} className="text-[#a3e635] shrink-0 mt-0.5" />
                            <span><strong>Usual Videos (Work / Study):</strong> Every video URL and search is verified by AI and given dedicated watch time.</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <AlertTriangle size={14} className="text-rose-400 shrink-0 mt-0.5" />
                            <span><strong>Unusual Videos (Shorts / Entertainment):</strong> Automatically blocked and closed by Distraction Shield.</span>
                        </li>
                    </ul>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                        type="button"
                        onClick={handleAcknowledge}
                        style={{ color: '#ffffff' }}
                        className="flex-1 h-11 px-4 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)]"
                    >
                        <CheckCircle2 size={15} />
                        Acknowledge & Continue
                    </button>
                    {onNavigateSafeViewer && (
                        <button
                            type="button"
                            onClick={onNavigateSafeViewer}
                            className="h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-zinc-200 hover:text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                        >
                            Focus Portal
                        </button>
                    )}
                </div>
            </div>
        </PopupShell>
    );
};

const YouTubeUsualCard: React.FC<BlockingOverlayProps> = ({
    winTitle,
    onGrantAccess,
    onClose
}) => {
    usePopupSpeech(
        `Usual video verified.${winTitle ? ` ${winTitle}.` : ''} You are clear to watch.`,
        true,
        `yt-usual|${winTitle || ''}`
    );

    const handleContinue = () => {
        if (onGrantAccess) {
            onGrantAccess('YouTube Usual', 0, 'Usual YouTube video');
        } else {
            onClose?.();
        }
    };

    return (
        <PopupShell
            size="md"
            accent="neon"
            zIndexClass="z-[9999]"
            closeOnBackdrop={false}
            showCloseButton={false}
            className="max-w-[440px] font-sans select-none"
        >
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-white/10">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.neon}`}>
                    <Youtube size={19} />
                </div>
                <h2 className="text-base font-bold popup-title tracking-tight">
                    Usual Video Verified
                </h2>
            </div>

            <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
                    <div className="flex items-start gap-2.5">
                        <CheckCircle2 size={16} className="text-[#a3e635] shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-1">
                            <p className="text-xs font-mono text-zinc-400 uppercase tracking-wider">
                                Verified Video
                            </p>
                            <p className="text-sm font-semibold text-white leading-snug break-words">
                                {winTitle || 'Productive YouTube Video'}
                            </p>
                        </div>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleContinue}
                    style={{ color: '#ffffff' }}
                    className="w-full h-11 px-4 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)]"
                >
                    <Play size={14} />
                    Continue Watching
                </button>
            </div>
        </PopupShell>
    );
};

const useCountdown = (initialSeconds: number, active: boolean, resetKey: string): number => {
    const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

    useEffect(() => {
        if (!active) return;
        setSecondsLeft(initialSeconds);
        const interval = setInterval(() => {
            setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(interval);
    }, [initialSeconds, active, resetKey]);

    return secondsLeft;
};

const getExtensionOffer = (
    isQuotaExhausted: boolean,
    remainingQuota: number,
    onGrantAccess?: BlockingOverlayProps['onGrantAccess']
) => {
    const canExtend = !isQuotaExhausted && remainingQuota >= 1 && Boolean(onGrantAccess);
    const extMins = Math.min(2, Math.max(0, remainingQuota));
    const unit = extMins === 1 ? 'minute' : 'minutes';
    return { canExtend, extMins, unit };
};

const YouTubeUnverifiedCard: React.FC<BlockingOverlayProps> = ({
    winTitle,
    winUrl,
    distractionReason,
    objectiveTitle,
    remainingQuota = SHARED_DISTRACTION_LIMIT_MINUTES,
    isQuotaExhausted = false,
    onClose,
    onGrantAccess
}) => {
    const effectiveExhausted = isQuotaExhausted || remainingQuota < 1;

    return (
        <PopupShell
            size="lg"
            accent="warning"
            zIndexClass="z-[9999]"
            onClose={onClose}
            showCloseButton
            className="max-w-[480px] font-sans select-none"
        >
            <div className="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-white/10 pr-8">
                <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.warning}`}>
                        <Youtube size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-amber-300">
                                AI Offline · Manual Check
                            </span>
                            {objectiveTitle && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-200 truncate max-w-[200px]">
                                    <Target size={10} className="text-[#a3e635] shrink-0" />
                                    {objectiveTitle}
                                </span>
                            )}
                        </div>
                        <h2 className="text-base font-bold popup-title tracking-tight mt-0.5">
                            Study or Break?
                        </h2>
                    </div>
                </div>
            </div>

            <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                    <p className="text-xs font-mono text-amber-200 uppercase tracking-wider">
                        Is this video for study/research or a break?
                    </p>
                    <p className="text-sm font-semibold text-white leading-snug break-words">
                        {winTitle || 'YouTube Video'}
                    </p>
                    {winUrl && (
                        <p className="text-[11px] font-mono text-zinc-400 truncate">
                            {winUrl}
                        </p>
                    )}
                    {distractionReason && (
                        <p className="text-[11px] text-zinc-400 leading-relaxed pt-1">
                            {distractionReason}
                        </p>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                    {onGrantAccess && (
                        <button
                            type="button"
                            onClick={() => onGrantAccess('YouTube Mark Usual', 0, 'Marked as usual')}
                            className="flex-1 h-11 px-4 rounded-xl bg-[#a3e635]/15 hover:bg-[#a3e635]/25 border border-[#a3e635]/40 text-[#a3e635] font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                            <CheckCircle2 size={14} />
                            Mark as Usual (Study)
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-11 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                    >
                        Treat as Break / Close
                    </button>
                </div>

                {!effectiveExhausted && onGrantAccess && (
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3 flex-wrap">
                        <span className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
                            <Clock size={12} className="text-zinc-500" />
                            Take a short rest? ({remainingQuota}m left)
                        </span>
                        <div className="flex items-center gap-1.5">
                            {[2, 5, 10].map((mins) => {
                                const disabled = mins > remainingQuota;
                                return (
                                    <button
                                        key={mins}
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => onGrantAccess('YouTube', mins, `${mins}m YouTube rest`)}
                                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition-colors ${
                                            disabled
                                                ? 'bg-white/[0.02] border-white/5 text-zinc-600 cursor-not-allowed'
                                                : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-zinc-200 hover:text-white cursor-pointer'
                                        }`}
                                    >
                                        Rest {mins}m
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </PopupShell>
    );
};

const YouTubeDistractionCard: React.FC<BlockingOverlayProps> = ({
    winTitle,
    winUrl,
    distractionReason,
    objectiveTitle,
    remainingQuota = SHARED_DISTRACTION_LIMIT_MINUTES,
    isQuotaExhausted = false,
    onClose,
    onGrantAccess
}) => {
    const [markedUsual, setMarkedUsual] = useState(false);
    const [granting, setGranting] = useState(false);
    const countdownActive = !markedUsual && !granting;
    const secondsLeft = useCountdown(10, countdownActive, winTitle || '');
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (countdownActive && secondsLeft === 0) {
            onCloseRef.current?.();
        }
    }, [countdownActive, secondsLeft]);

    usePopupSpeech(
        `Distraction detected on YouTube.${objectiveTitle ? ` Your objective is ${objectiveTitle}.` : ''} Return to productive content.`,
        true,
        `yt-dist|${winTitle || ''}|${objectiveTitle || ''}`
    );

    const handleSearchObjective = () => {
        openYouTubeUsualSearch(objectiveTitle);
        onClose?.();
    };

    const handleMarkAsUsual = () => {
        setMarkedUsual(true);
        onGrantAccess?.('YouTube Mark Usual', 0, 'Marked as usual');
    };

    const handleRest = (mins: number) => {
        setGranting(true);
        onGrantAccess?.('YouTube', mins, `${mins}m YouTube rest`);
    };

    const effectiveExhausted = isQuotaExhausted || remainingQuota < 1;
    const progressPct = Math.max(0, Math.min(100, (secondsLeft / 10) * 100));

    return (
        <PopupShell
            size="lg"
            accent="danger"
            zIndexClass="z-[9999]"
            onClose={onClose}
            showCloseButton={false}
            closeOnBackdrop={false}
            disableEscapeClose
            className="max-w-[480px] font-sans select-none"
        >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.danger}`}>
                        <Youtube size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-rose-400">
                                YouTube • Unusual Video Blocked
                            </span>
                            {objectiveTitle && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-mono text-zinc-200 truncate max-w-[200px]">
                                    <Target size={10} className="text-[#a3e635] shrink-0" />
                                    {objectiveTitle}
                                </span>
                            )}
                        </div>
                        <h2 className="text-base font-bold popup-title tracking-tight mt-0.5">
                            Unusual Video Detected
                        </h2>
                    </div>
                </div>
                {countdownActive && (
                    <span
                        aria-label={`Closing automatically in ${secondsLeft} seconds`}
                        className="shrink-0 px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 font-mono text-[11px] font-bold tabular-nums"
                    >
                        {secondsLeft}s
                    </span>
                )}
            </div>

            {/* Detected Video Info */}
            <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
                    <div className="flex items-start gap-2.5">
                        <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />
                        <div className="min-w-0 space-y-1">
                            <p className="text-xs font-mono text-zinc-400 uppercase tracking-wider">
                                Flagged Unusual Video
                            </p>
                            <p className="text-sm font-semibold text-white leading-snug break-words">
                                {winTitle || 'YouTube Entertainment / Shorts'}
                            </p>
                            {winUrl && (
                                <p className="text-[11px] font-mono text-zinc-400 truncate">
                                    {winUrl}
                                </p>
                            )}
                        </div>
                    </div>
                    {distractionReason && (
                        <p className="text-xs text-zinc-300 leading-relaxed pl-6">
                            {distractionReason}
                        </p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[11px] font-mono text-rose-300">
                        <span>
                            {markedUsual
                                ? 'Auto-close cancelled — saving override'
                                : granting
                                ? 'Auto-close cancelled — starting rest timer'
                                : `Closing automatically in ${secondsLeft}s unless you pick a rest timer`}
                        </span>
                        {countdownActive && <span className="font-bold text-rose-200 tabular-nums">{secondsLeft}s</span>}
                    </div>
                    {countdownActive && (
                        <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                            <div
                                className="h-full bg-[#FF5B1F] transition-all duration-1000 linear"
                                style={{ width: `${progressPct}%` }}
                            />
                        </div>
                    )}
                </div>

                {/* Primary Actions */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                        type="button"
                        onClick={handleSearchObjective}
                        style={{ color: '#ffffff' }}
                        className="flex-1 h-11 px-4 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)]"
                    >
                        <ExternalLink size={14} />
                        {objectiveTitle ? `Search "${objectiveTitle}"` : 'Search Productive Video'}
                    </button>
                    {onGrantAccess && (
                        <button
                            type="button"
                            onClick={handleMarkAsUsual}
                            className="h-11 px-4 rounded-xl bg-[#a3e635]/15 hover:bg-[#a3e635]/25 border border-[#a3e635]/40 text-[#a3e635] font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                            <CheckCircle2 size={14} />
                            Mark as Usual
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-11 px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-zinc-200 hover:text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                    >
                        Close Tab
                    </button>
                </div>

                {!effectiveExhausted && onGrantAccess && (
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3 flex-wrap">
                        <span className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
                            <Clock size={12} className="text-zinc-500" />
                            Take a short rest? ({remainingQuota}m shared rest left)
                        </span>
                        <div className="flex items-center gap-1.5">
                            {[2, 5, 10].map((mins) => {
                                const disabled = mins > remainingQuota;
                                return (
                                    <button
                                        key={mins}
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => handleRest(mins)}
                                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-semibold transition-colors ${
                                            disabled
                                                ? 'bg-white/[0.02] border-white/5 text-zinc-600 cursor-not-allowed'
                                                : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-zinc-200 hover:text-white cursor-pointer'
                                        }`}
                                    >
                                        Rest {mins}m
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </PopupShell>
    );
};

const YouTubeLimitExceededCard: React.FC<BlockingOverlayProps> = ({
    winTitle,
    winUrl,
    objectiveTitle,
    remainingQuota = 0,
    appLimit = SHARED_DISTRACTION_LIMIT_MINUTES,
    isQuotaExhausted = false,
    onGrantAccess,
    onClose
}) => {
    const { canExtend, extMins, unit } = getExtensionOffer(isQuotaExhausted, remainingQuota, onGrantAccess);
    const secondsLeft = useCountdown(canExtend ? 15 : 10, true, `${winTitle || ''}|${winUrl || ''}|${canExtend}`);

    usePopupSpeech(
        canExtend
            ? `Time is up for YouTube. Want ${extMins} more ${unit}? You have ${remainingQuota} minutes of shared rest left today.`
            : 'Time limit exceeded for YouTube. Return to focus now.',
        true,
        `yt-limit|${winTitle || ''}|${winUrl || ''}|${canExtend}|${remainingQuota}`
    );

    const handleExtend = () => {
        if (!canExtend || !onGrantAccess) return;
        onGrantAccess('YouTube', extMins, `+${extMins}m extension`);
    };

    const handleStartUsual = () => {
        onClose?.();
        setTimeout(() => openYouTubeUsualSearch(objectiveTitle), 350);
    };

    return (
        <PopupShell
            size="md"
            accent="danger"
            zIndexClass="z-[9999]"
            closeOnBackdrop={false}
            showCloseButton={false}
            className="max-w-[460px] font-sans select-none"
        >
            {/* Top-Right Auto-Close Timer */}
            <div className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/40 text-xs font-mono font-bold text-rose-300">
                <Clock size={12} className="text-rose-400" />
                <span>{secondsLeft}s</span>
            </div>

            <div className="flex items-start gap-3 pb-4 mb-4 border-b border-white/10 pr-20">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${POPUP_BADGE_CLASSES.danger}`}>
                    <Lock size={19} />
                </div>
                <div className="min-w-0">
                    <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-rose-400">
                        YouTube • Time Has Exceeded
                    </span>
                    <h2 className="text-base font-bold popup-title tracking-tight mt-0.5">
                        Time Limit Exceeded
                    </h2>
                </div>
            </div>

            <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1.5">
                    <p className="text-sm font-semibold text-white leading-snug">
                        {canExtend
                            ? `Time is up. Need +${extMins} more ${unit}? (${remainingQuota}m / ${appLimit}m shared rest left)`
                            : 'Your shared rest limit is over. Close this YouTube video tab and return to focus.'}
                    </p>
                    {winTitle && (
                        <p className="text-xs text-zinc-300 truncate">
                            {winTitle}
                        </p>
                    )}
                    {winUrl && (
                        <p className="text-[11px] font-mono text-zinc-400 truncate">
                            {winUrl}
                        </p>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                    {canExtend ? (
                        <button
                            type="button"
                            onClick={handleExtend}
                            style={{ color: '#ffffff' }}
                            className="flex-1 h-11 px-4 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)]"
                        >
                            <Clock size={14} />
                            +{extMins} More Minutes
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleStartUsual}
                            style={{ color: '#ffffff' }}
                            className="flex-1 h-11 px-4 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,91,31,0.35)]"
                        >
                            <ExternalLink size={14} />
                            Start a Usual Video
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-11 px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-zinc-200 hover:text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
                    >
                        {canExtend ? 'Close Tab' : 'Close This Tab'}
                    </button>
                </div>
            </div>
        </PopupShell>
    );
};

const StandardBlockingOverlay: React.FC<BlockingOverlayProps> = ({ 
    type, 
    appName, 
    dailyGoalMet,
    remainingQuota = 0,
    appLimit = SHARED_DISTRACTION_LIMIT_MINUTES,
    isQuotaExhausted = false,
    onIgnore, 
    onStartFocus, 
    onGrantAccess,
    onClose 
}) => {
    const [showChallenge, setShowChallenge] = useState(false);
    const { canExtend: canExtendLimit, extMins, unit } = getExtensionOffer(
        type !== 'LIMIT_REACHED' || isQuotaExhausted,
        remainingQuota,
        onGrantAccess
    );
    const secondsLeft = useCountdown(15, canExtendLimit, `${appName}|${remainingQuota}`);

    const content: Record<BlockingType, {
        accent: PopupAccent;
        color: string;
        icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
        title: string;
        message: string;
        action: string | null;
    }> = {
        HARD: {
            accent: 'danger',
            color: 'text-rose-500',
            icon: ShieldAlert,
            title: 'Access Denied',
            message: `${appName} is permanently blocked.`,
            action: null
        },
        SOFT_FOCUS: {
            accent: 'warning',
            color: 'text-amber-500',
            icon: Lock,
            title: 'Focus Active',
            message: `${appName} is paused during your focus session.`,
            action: 'Override'
        },
        SOFT_UNMET: {
            accent: dailyGoalMet ? 'info' : 'warning',
            color: dailyGoalMet ? 'text-sky-500' : 'text-amber-500',
            icon: Shield,
            title: dailyGoalMet ? 'Daily Goal Met' : 'Goal Incomplete',
            message: dailyGoalMet
                ? `Goal complete. Use ${appName} intentionally.`
                : 'Finish your daily focus goal first.',
            action: dailyGoalMet ? 'Proceed' : 'Override'
        },
        LIMIT_REACHED: {
            accent: canExtendLimit ? 'warning' : 'danger',
            color: canExtendLimit ? 'text-amber-500' : 'text-rose-500',
            icon: canExtendLimit ? Clock : Lock,
            title: canExtendLimit ? "Time's Up" : 'Time Limit Exceeded',
            message: canExtendLimit
                ? `Need +${extMins} more ${unit} on ${appName}? (${remainingQuota}m / ${appLimit}m shared rest left)`
                : `Shared ${appLimit}m daily rest limit used for ${appName}.`,
            action: null
        },
        SOFT_MET: {
            accent: 'info',
            color: 'text-sky-500',
            icon: Shield,
            title: 'Caution Advised',
            message: `Daily goal met. Use ${appName} with intent.`,
            action: 'Proceed'
        },
        INTERROGATION: {
            accent: 'danger',
            color: 'text-rose-500',
            icon: ShieldAlert,
            title: 'Intent Audit',
            message: `Confirm your reason for opening ${appName}.`,
            action: null
        },
        YOUTUBE_DISTRACTION: {
            accent: 'danger',
            color: 'text-rose-500',
            icon: Youtube,
            title: 'Off-Track Video Detected',
            message: 'Distraction detected on YouTube.',
            action: null
        },
        YOUTUBE_INSTRUCTION: {
            accent: 'neon',
            color: 'text-[#FF7A45]',
            icon: Youtube,
            title: 'Use YouTube for Your Success',
            message: 'Use YouTube intentionally for your work and study.',
            action: 'Acknowledge'
        },
        YOUTUBE_USUAL: {
            accent: 'neon',
            color: 'text-[#a3e635]',
            icon: Youtube,
            title: 'Usual Video Verified',
            message: 'Allocate time for your productive YouTube video.',
            action: null
        },
        YOUTUBE_UNVERIFIED: {
            accent: 'warning',
            color: 'text-amber-400',
            icon: Youtube,
            title: 'Study or Break?',
            message: 'AI check unavailable — confirm whether this video is for study or a break.',
            action: null
        }
    };

    const config = content[type] || content.HARD;
    const Icon = config.icon;

    usePopupSpeech(`${config.title}. ${config.message}`, true, `${type}|${appName}|${canExtendLimit}|${remainingQuota}`);

    const handleActionSuccess = () => {
        setShowChallenge(false);
        if (onIgnore) onIgnore();
    };

    const handleActionFailure = () => {
        setShowChallenge(false);
    };

    return (
        <>
            <AnimatePresence>
                {showChallenge && (
                    <TypingChallenge
                        onSuccess={handleActionSuccess}
                        onFailure={handleActionFailure}
                    />
                )}
            </AnimatePresence>

            <PopupShell
                size="sm"
                accent={config.accent}
                zIndexClass="z-[9999]"
                onClose={type !== 'HARD' ? onClose : undefined}
                closeOnBackdrop={type !== 'HARD'}
                showCloseButton={Boolean(type !== 'HARD' && onClose)}
            >
                <div className="flex flex-col items-center text-center pt-1">
                    <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center mb-5 ${POPUP_BADGE_CLASSES[config.accent]}`}>
                        <Icon size={30} strokeWidth={2.2} />
                    </div>

                    <h2 className={`text-2xl font-black uppercase tracking-tight mb-2 ${config.color}`}>
                        {config.title}
                    </h2>

                    <p className="popup-title text-xs font-mono leading-relaxed mb-6 max-w-[90%]">
                        {config.message}
                    </p>

                    <div className="flex flex-col gap-2.5 w-full">
                        {type === 'SOFT_UNMET' && !dailyGoalMet && onStartFocus && (
                            <button
                                onClick={onStartFocus}
                                className={`w-full py-3.5 rounded-2xl text-xs font-black uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all ${POPUP_PRIMARY_BTN_CLASSES.neon}`}
                            >
                                <Play size={14} fill="currentColor" /> Start Focus
                            </button>
                        )}

                        {config.action && (
                            <button
                                onClick={() => {
                                    if (type === 'SOFT_FOCUS' || (type === 'SOFT_UNMET' && !dailyGoalMet)) {
                                        setShowChallenge(true);
                                    } else if (onIgnore) {
                                        onIgnore();
                                    }
                                }}
                                className="w-full py-3.5 rounded-2xl popup-surface popup-surface-hover text-xs font-bold uppercase tracking-[0.16em] transition-all"
                            >
                                {config.action}
                            </button>
                        )}

                        {canExtendLimit && onGrantAccess && (
                            <button
                                type="button"
                                onClick={() => onGrantAccess(appName, extMins, `+${extMins}m extension`)}
                                style={{ color: '#ffffff' }}
                                className="w-full py-3.5 rounded-2xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white text-xs font-black uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-[0_0_20px_rgba(255,91,31,0.35)]"
                            >
                                <Clock size={14} /> +{extMins} More Minutes
                            </button>
                        )}

                        {!config.action && type !== 'HARD' && onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                className="w-full py-3.5 rounded-2xl popup-surface popup-surface-hover text-xs font-bold uppercase tracking-[0.16em] transition-all cursor-pointer"
                            >
                                {canExtendLimit ? `Close & Refocus (${secondsLeft}s)` : 'Dismiss'}
                            </button>
                        )}
                    </div>
                </div>
            </PopupShell>
        </>
    );
};
