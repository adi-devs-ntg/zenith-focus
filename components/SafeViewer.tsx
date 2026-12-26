import React, { useState, useRef, useEffect } from 'react';
import { Search, ShieldCheck, Lock, AlertTriangle, ArrowLeft, ExternalLink, Target, Youtube, CheckCircle2 } from 'lucide-react';
import { isAdultContentDetected } from '../constants';
import { classifyYouTubeVideo, extractYouTubeSearchQuery } from '../utils/gemini';

interface SafeViewerProps {
    objectiveTitle?: string;
}

export const SafeViewer: React.FC<SafeViewerProps> = ({ objectiveTitle }) => {
    const [acknowledged, setAcknowledged] = useState<boolean>(() => {
        try {
            return typeof localStorage !== 'undefined' && localStorage.getItem('zenith_yt_acknowledged') === '1';
        } catch {
            return false;
        }
    });
    const [query, setQuery] = useState('');
    const [activeKeyword, setActiveKeyword] = useState<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const webviewRef = useRef<any>(null);
    const [status, setStatus] = useState<'IDLE' | 'CHECKING' | 'CONFIRMED' | 'SEARCHING' | 'WATCHING' | 'BLOCKED'>('IDLE');
    const [confirmedReason, setConfirmedReason] = useState<string>('');
    const [blockedReason, setBlockedReason] = useState<string>('');
    const [externalLaunched, setExternalLaunched] = useState(false);

    const handleAcknowledge = () => {
        setAcknowledged(true);
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('zenith_yt_acknowledged', '1');
            }
        } catch {
            // Ignore storage errors in restricted environments
        }
    };

    const verifyYouTubeIntent = async (rawInput: string, targetUrl: string): Promise<boolean> => {
        const subject = extractYouTubeSearchQuery(targetUrl) || rawInput.trim();
        if (!subject) return true;

        if (isAdultContentDetected(subject, targetUrl)) {
            setBlockedReason('Adult Content Intercepted - Zero Tolerance Policy Active');
            setStatus('BLOCKED');
            return false;
        }

        if (/\/shorts\//i.test(targetUrl)) {
            setBlockedReason('YouTube Shorts are blocked. Stay focused on long-form study content.');
            setStatus('BLOCKED');
            return false;
        }

        setStatus('CHECKING');
        const res = await classifyYouTubeVideo(subject, objectiveTitle, targetUrl);
        if (res.isDistraction) {
            setConfirmedReason('');
            setBlockedReason(res.reason || 'Off-goal or distracting YouTube search detected.');
            setStatus('BLOCKED');
            return false;
        }
        setConfirmedReason(res.reason || 'Productive search confirmed.');
        return true;
    };

    const openExternalYouTube = async (customQuery?: string) => {
        const raw = (customQuery ?? query).trim();
        let targetUrl = 'https://www.youtube.com';

        if (raw) {
            if (/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(raw)) {
                targetUrl = raw;
            } else {
                targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(raw)}`;
            }
        }

        if (raw) {
            const allowed = await verifyYouTubeIntent(raw, targetUrl);
            if (!allowed) return;
        }

        if (window.electronAPI?.openExternal) {
            window.electronAPI.openExternal(targetUrl);
        } else {
            window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
        setStatus('CONFIRMED');
        setExternalLaunched(true);
    };

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!query.trim()) return;

        const q = query.trim();
        const isDirectUrl = /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(q);
        const targetUrl = isDirectUrl
            ? q
            : `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&safe=active`;

        setActiveKeyword(q);
        const allowed = await verifyYouTubeIntent(q, targetUrl);
        if (!allowed) {
            setUrl(null);
            return;
        }

        setUrl(targetUrl);
        setStatus('SEARCHING');
    };

    const handleReset = () => {
        setActiveKeyword(null);
        setUrl(null);
        setQuery('');
        setStatus('IDLE');
        setBlockedReason('');
    };

    useEffect(() => {
        const webview = webviewRef.current;
        if (!webview) return;

        const onDidFinishLoad = () => {
            // 1. Inject CSS to hide feeds, shorts, recommendations
            webview.insertCSS(`
                /* Shorts & Feed Removal */
                ytd-reel-shelf-renderer, 
                ytd-rich-shelf-renderer[is-shorts],
                ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts]),
                ytd-mini-guide-entry-renderer[aria-label="Shorts"],
                ytd-guide-entry-renderer:has(a[href^="/shorts"]),
                ytd-grid-video-renderer:has(a[href^="/shorts"]),
                ytd-video-renderer:has(a[href^="/shorts"]),
                ytd-compact-video-renderer:has(a[href^="/shorts"]),
                a[href^="/shorts"],
                .ytd-shorts, 
                #shorts-container,
                #endpoint.yt-simple-endpoint.ytd-guide-entry-renderer[title="Shorts"] { 
                    display: none !important; 
                    visibility: hidden !important;
                    height: 0 !important;
                    width: 0 !important;
                    overflow: hidden !important;
                }
                
                /* Hide Sidebar Recommendations in Watch Mode & Social Distractions */
                #secondary, #related, #comments { display: none !important; }
                
                /* UI Cleanup */
                .ytp-autonav-endscreen-button-container { display: none !important; }
                body[video-id] #primary { max-width: 100% !important; margin: 0 auto !important; }
                body[video-id] #columns { max-width: 1200px !important; margin: 0 auto !important; }
             `);

            // 2. Inject JavaScript Watchdog (Shorts-Only)
            const watchdogScript = `
                (function() {
                    const blockShorts = () => {
                        if (window.location.pathname.startsWith('/shorts/')) {
                            console.warn("[SafeViewer] Shorts Intercepted");
                            window.stop();
                            window.history.back();
                            return;
                        }

                        const selectors = [
                            'ytd-reel-shelf-renderer',
                            'ytd-rich-shelf-renderer[is-shorts]',
                            'a[href^="/shorts"]',
                            'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
                            'ytd-guide-entry-renderer:has(a[href^="/shorts"])'
                        ];
                        
                        selectors.forEach(s => {
                            document.querySelectorAll(s).forEach(el => el.remove());
                        });
                    };

                    blockShorts();
                    setInterval(blockShorts, 1000);
                    
                    document.addEventListener('click', (e) => {
                        const link = e.target.closest('a');
                        if (link && (link.href.includes('/shorts/') || link.getAttribute('href')?.startsWith('/shorts'))) {
                            e.preventDefault();
                            e.stopPropagation();
                            console.warn("[SafeViewer] Shorts Link Blocked");
                        }
                    }, true);
                })();
            `;
            webview.executeJavaScript(watchdogScript);
        };

        const onWillNavigate = (e: any) => {
            const destUrl = (e.url || "").toLowerCase();

            const isAdult = isAdultContentDetected('', destUrl);

            if (isAdult) {
                setBlockedReason('Adult Content Navigation Intercepted');
                setStatus('BLOCKED');
                webview.stop();
                return;
            }

            if (destUrl.includes('/shorts/')) {
                setBlockedReason('YouTube Shorts are blocked. Stay focused on long-form study content.');
                setStatus('BLOCKED');
                webview.stop();
                setTimeout(() => {
                    webview.goBack?.();
                    setStatus('WATCHING');
                }, 800);
                return;
            }

            const searched = extractYouTubeSearchQuery(e.url || '');
            if (searched) {
                setActiveKeyword(searched);
                classifyYouTubeVideo(searched, objectiveTitle, e.url || '')
                    .then((res) => {
                        if (res.isDistraction) {
                            setBlockedReason(res.reason || `Search "${searched}" is off-goal.`);
                            setStatus('BLOCKED');
                            webview.stop();
                        }
                    })
                    .catch(() => {});
            }

            if (destUrl.includes('/watch?v=')) {
                setStatus('WATCHING');
            } else if (destUrl.includes('/results?')) {
                setStatus('SEARCHING');
            }
        };

        const onPageTitleUpdated = (e: any) => {
            const pageTitle = (e?.title || '').trim();
            if (!pageTitle || pageTitle.toLowerCase() === 'youtube') return;
            classifyYouTubeVideo(pageTitle, objectiveTitle || activeKeyword || '', webview.getURL?.() || '')
                .then((res) => {
                    if (res.isDistraction) {
                        setBlockedReason(res.reason || 'Off-track or entertainment video intercepted.');
                        setStatus('BLOCKED');
                        webview.stop();
                    }
                })
                .catch(() => {});
        };

        webview.addEventListener('did-finish-load', onDidFinishLoad);
        webview.addEventListener('page-title-updated', onPageTitleUpdated);
        webview.addEventListener('will-navigate', onWillNavigate);
        webview.addEventListener('did-navigate', onWillNavigate);
        webview.addEventListener('did-navigate-in-page', onWillNavigate);
        webview.addEventListener('did-start-navigation', onWillNavigate);

        return () => {
            webview.removeEventListener('did-finish-load', onDidFinishLoad);
            webview.removeEventListener('page-title-updated', onPageTitleUpdated);
            webview.removeEventListener('will-navigate', onWillNavigate);
            webview.removeEventListener('did-navigate', onWillNavigate);
            webview.removeEventListener('did-navigate-in-page', onWillNavigate);
            webview.removeEventListener('did-start-navigation', onWillNavigate);
        };
    }, [activeKeyword, objectiveTitle]);

    return (
        <div className="w-full h-full flex flex-col bg-transparent text-white font-sans overflow-hidden">
            {/* Header / Control Bar */}
            <div className="h-14 border border-white/10 flex items-center px-5 justify-between bg-black/30 backdrop-blur-xl rounded-2xl mb-4 shrink-0 shadow-lg">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/15 text-[#a3e635] flex items-center justify-center shadow-sm">
                        <ShieldCheck size={16} />
                    </div>
                    <span className="font-mono font-bold uppercase tracking-wider text-xs text-gray-200">Intentional Search</span>
                    
                    {activeKeyword && (
                        <div className="flex items-center gap-2 px-3 py-1 bg-white/[0.08] rounded-xl border border-white/15">
                            <Lock size={11} className="text-[#a3e635]" />
                            <span className="text-xs text-gray-200 font-mono">Focusing on: <span className="text-white font-bold">"{activeKeyword}"</span></span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {objectiveTitle && (
                        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.06] border border-white/10 rounded-xl text-xs font-mono text-zinc-200">
                            <Target size={12} className="text-[#a3e635]" />
                            <span className="truncate max-w-[160px]">{objectiveTitle}</span>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => openExternalYouTube(activeKeyword || query || objectiveTitle || '')}
                        className="text-xs text-white font-semibold px-3.5 py-1.5 bg-[#FF5B1F] hover:bg-[#FF7138] rounded-xl transition-all flex items-center gap-1.5 font-mono shadow-sm cursor-pointer"
                    >
                        <ExternalLink size={13} /> Enter YouTube
                    </button>
                    {activeKeyword && (
                        <button
                            onClick={handleReset}
                            className="text-xs text-gray-200 hover:text-white uppercase tracking-wider font-semibold px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-all flex items-center gap-2 font-mono shadow-sm cursor-pointer"
                        >
                            <ArrowLeft size={13} /> New Search
                        </button>
                    )}
                </div>
            </div>

            {/* Main Area */}
            <div className="flex-1 relative overflow-hidden">
                {!acknowledged ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto">
                        <div className="w-full bg-black/40 border border-[#FF5B1F]/30 backdrop-blur-2xl rounded-3xl p-8 shadow-2xl flex flex-col items-center">
                            <div className="w-14 h-14 bg-[#FF5B1F]/15 rounded-2xl flex items-center justify-center border border-[#FF5B1F]/30 mb-5 text-[#FF7A45] shadow-md">
                                <Youtube size={28} />
                            </div>
                            <h2 className="text-xl md:text-2xl font-extrabold text-white tracking-tight mb-2">
                                Use YouTube for Your Success
                            </h2>
                            <p className="text-gray-300 text-xs md:text-sm mb-5 leading-relaxed">
                                If you are using YouTube, use it for your work, learning, and growth. Every search is checked by AI against your goal, and Shorts or random gaming streams are blocked.
                            </p>
                            {objectiveTitle && (
                                <div className="mb-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/10 text-xs font-mono text-zinc-200">
                                    <Target size={12} className="text-[#a3e635]" />
                                    <span>Goal: <strong className="text-white">{objectiveTitle}</strong></span>
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={handleAcknowledge}
                                className="w-full h-11 px-6 rounded-xl bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold text-xs uppercase font-mono tracking-wider transition-all shadow-[0_0_20px_rgba(255,91,31,0.35)] flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <CheckCircle2 size={15} />
                                Acknowledge & Enter YouTube
                            </button>
                        </div>
                    </div>
                ) : !activeKeyword || !url ? (
                    /* Search Mode */
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center max-w-2xl mx-auto">
                        <div className="w-full bg-black/30 border border-white/10 backdrop-blur-2xl rounded-3xl p-8 md:p-12 shadow-2xl flex flex-col items-center">
                            <div className="w-14 h-14 bg-white/[0.06] rounded-2xl flex items-center justify-center border border-white/15 mb-5 text-[#a3e635] shadow-md">
                                <Search size={26} />
                            </div>
                            
                            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight mb-2">
                                YouTube Focus Portal
                            </h2>
                            <p className="text-gray-300 text-xs md:text-sm mb-6 max-w-md leading-relaxed font-normal">
                                Open YouTube in your ad-free browser with live AI Watchdog. Productive videos stay unlocked; Shorts, movie reviews, and distractions trigger a warning card.
                            </p>

                            {objectiveTitle && (
                                <button
                                    type="button"
                                    onClick={() => openExternalYouTube(objectiveTitle)}
                                    className="mb-5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#a3e635]/10 border border-[#a3e635]/30 text-xs font-mono text-[#a3e635] hover:bg-[#a3e635]/20 transition-colors cursor-pointer"
                                >
                                    <Target size={12} />
                                    <span>Active Objective: <strong className="text-white">{objectiveTitle}</strong> — Click to search on YouTube</span>
                                </button>
                            )}

                            <form onSubmit={handleSearch} className="w-full relative group">
                                <div className="relative flex flex-col sm:flex-row sm:items-center gap-2 bg-black/50 border border-white/15 rounded-2xl p-2 focus-within:border-white/40 transition-all shadow-xl backdrop-blur-xl">
                                    <div className="flex items-center flex-1 min-w-0">
                                        <Search size={18} className="ml-3 text-gray-400 shrink-0" />
                                        <input
                                            type="text"
                                            value={query}
                                            onChange={(e) => setQuery(e.target.value)}
                                            placeholder={objectiveTitle ? `Search "${objectiveTitle}" or paste YouTube URL...` : 'Search topic or paste YouTube URL...'}
                                            className="flex-1 bg-transparent border-none px-4 py-2.5 text-sm font-medium text-white placeholder:text-gray-400 outline-none min-w-0"
                                            autoFocus
                                        />
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => openExternalYouTube()}
                                            className="bg-[#FF5B1F] hover:bg-[#FF7138] text-white px-4 py-2.5 rounded-xl font-bold text-xs uppercase font-mono tracking-wider transition-all shadow-md active:scale-95 flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Youtube size={14} /> Open Browser
                                        </button>
                                        <button 
                                            type="submit" 
                                            className="bg-white/10 hover:bg-white/20 text-white border border-white/15 px-4 py-2.5 rounded-xl font-bold text-xs uppercase font-mono tracking-wider transition-all active:scale-95 cursor-pointer"
                                        >
                                            In-App
                                        </button>
                                    </div>
                                </div>
                            </form>

                            {status === 'CHECKING' && (
                                <div className="mt-4 px-4 py-2 rounded-xl bg-white/[0.06] border border-white/15 text-zinc-300 text-xs font-mono">
                                    AI Guardian is checking your search against your goal...
                                </div>
                            )}

                            {status === 'BLOCKED' && (
                                <div className="mt-5 w-full px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono flex items-center justify-between gap-3 text-left">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <AlertTriangle size={15} className="shrink-0 text-rose-400" />
                                        <span className="truncate">{blockedReason || 'Off-goal search blocked by AI.'}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleReset}
                                        className="shrink-0 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] uppercase cursor-pointer"
                                    >
                                        Clear
                                    </button>
                                </div>
                            )}

                            {externalLaunched && status !== 'BLOCKED' && (
                                <div className="mt-5 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono flex items-center gap-2">
                                    <ShieldCheck size={14} className="shrink-0" />
                                    <span>{confirmedReason ? `Confirmed: ${confirmedReason}` : 'YouTube opened in your browser. Guardian is monitoring video titles against your objective.'}</span>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    /* Webview Container */
                    <div className="w-full h-full relative rounded-2xl overflow-hidden border border-white/10 bg-black/80 backdrop-blur-md shadow-2xl">
                        {status === 'BLOCKED' && (
                            <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center flex-col animate-fadeIn text-center p-6">
                                <AlertTriangle size={44} className="text-rose-500 mb-3" />
                                <h3 className="text-base font-bold text-white font-mono uppercase tracking-widest">
                                    {blockedReason || 'Restricted Content Intercepted'}
                                </h3>
                                <p className="text-xs text-gray-400 mt-2 font-mono">
                                    Zero tolerance policy active. Please search for productive topics.
                                </p>
                                <button
                                    onClick={handleReset}
                                    className="mt-6 px-4 py-2 bg-white text-black font-bold text-xs rounded-xl font-mono uppercase tracking-wider"
                                >
                                    Return to Search
                                </button>
                            </div>
                        )}
                        <webview
                            ref={webviewRef}
                            src={url || ''}
                            className="w-full h-full"
                        />
                    </div>
                )}
            </div>
        </div>
    );
};
