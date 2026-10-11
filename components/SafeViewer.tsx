import React, { useState, useRef, useEffect } from 'react';
import { Search, ShieldCheck, Lock, AlertTriangle, ArrowLeft } from 'lucide-react';
import { isAdultContentDetected } from '../constants';

export const SafeViewer: React.FC = () => {
    const [query, setQuery] = useState('');
    const [activeKeyword, setActiveKeyword] = useState<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const webviewRef = useRef<any>(null);
    const [status, setStatus] = useState<'IDLE' | 'SEARCHING' | 'WATCHING' | 'BLOCKED'>('IDLE');
    const [blockedReason, setBlockedReason] = useState<string>('');

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (!query.trim()) return;

        const q = query.trim().toLowerCase();
        const containsAdultContent = isAdultContentDetected(q);

        if (containsAdultContent) {
            setBlockedReason('Adult Content Intercepted - Zero Tolerance Policy Active');
            setStatus('BLOCKED');
            return;
        }

        setActiveKeyword(q);
        // Force SafeSearch / Restricted Mode in YouTube Search query
        setUrl(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&safe=active`);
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
                setStatus('BLOCKED');
                webview.stop();
                setTimeout(() => {
                    webview.goBack();
                    setStatus('WATCHING');
                }, 800);
                return;
            }

            if (destUrl.includes('/watch?v=')) {
                setStatus('WATCHING');
            } else if (destUrl.includes('/results?')) {
                setStatus('SEARCHING');
            }
        };

        webview.addEventListener('did-finish-load', onDidFinishLoad);
        webview.addEventListener('will-navigate', onWillNavigate);
        webview.addEventListener('did-navigate', onWillNavigate);
        webview.addEventListener('did-start-navigation', onWillNavigate);

        return () => {
            webview.removeEventListener('did-finish-load', onDidFinishLoad);
            webview.removeEventListener('will-navigate', onWillNavigate);
            webview.removeEventListener('did-navigate', onWillNavigate);
            webview.removeEventListener('did-start-navigation', onWillNavigate);
        };
    }, [activeKeyword]);

    return (
        <div className="w-full h-full flex flex-col bg-transparent text-white font-sans overflow-hidden">
            {/* Header / Control Bar */}
            <div className="h-14 border border-white/10 flex items-center px-5 justify-between bg-black/30 backdrop-blur-xl rounded-2xl mb-4 shrink-0 shadow-lg">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/15 text-emerald-400 flex items-center justify-center shadow-sm">
                        <ShieldCheck size={16} />
                    </div>
                    <span className="font-mono font-bold uppercase tracking-wider text-xs text-gray-200">Intentional Search</span>
                    
                    {activeKeyword && (
                        <div className="flex items-center gap-2 px-3 py-1 bg-white/[0.08] rounded-xl border border-white/15">
                            <Lock size={11} className="text-emerald-400" />
                            <span className="text-xs text-gray-200 font-mono">Focusing on: <span className="text-white font-bold">"{activeKeyword}"</span></span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {activeKeyword && (
                        <button
                            onClick={handleReset}
                            className="text-xs text-gray-200 hover:text-white uppercase tracking-wider font-semibold px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl transition-all flex items-center gap-2 font-mono shadow-sm"
                        >
                            <ArrowLeft size={13} /> New Search
                        </button>
                    )}
                </div>
            </div>

            {/* Main Area */}
            <div className="flex-1 relative overflow-hidden">
                {!activeKeyword ? (
                    /* Search Mode */
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center max-w-2xl mx-auto">
                        <div className="w-full bg-black/30 border border-white/10 backdrop-blur-2xl rounded-3xl p-8 md:p-12 shadow-2xl flex flex-col items-center">
                            <div className="w-14 h-14 bg-white/[0.06] rounded-2xl flex items-center justify-center border border-white/15 mb-5 text-emerald-400 shadow-md">
                                <Search size={26} />
                            </div>
                            
                            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight mb-2">
                                Search with Intention
                            </h2>
                            <p className="text-gray-300 text-xs md:text-sm mb-8 max-w-md leading-relaxed font-normal">
                                Distractions, algorithms, feeds, and recommendations are stripped away. Enter your topic to search intentionally.
                            </p>

                            <form onSubmit={handleSearch} className="w-full relative group">
                                <div className="relative flex items-center bg-black/50 border border-white/15 rounded-2xl p-2 focus-within:border-white/40 transition-all shadow-xl backdrop-blur-xl">
                                    <Search size={18} className="ml-3 text-gray-400" />
                                    <input
                                        type="text"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder="What do you want to learn today?"
                                        className="flex-1 bg-transparent border-none px-4 py-2.5 text-sm font-medium text-white placeholder:text-gray-400 outline-none"
                                        autoFocus
                                    />
                                    <button 
                                        type="submit" 
                                        className="bg-white hover:bg-zinc-200 text-black px-5 py-2.5 rounded-xl font-bold text-xs uppercase font-mono tracking-wider transition-all shadow-md active:scale-95"
                                    >
                                        Search
                                    </button>
                                </div>
                            </form>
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
