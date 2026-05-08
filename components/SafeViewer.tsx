import React, { useState, useRef, useEffect } from 'react';
import { Search, Youtube, ShieldCheck, Lock, AlertTriangle, ArrowLeft } from 'lucide-react';

export const SafeViewer: React.FC = () => {
    const [query, setQuery] = useState('');
    const [activeKeyword, setActiveKeyword] = useState<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const webviewRef = useRef<any>(null);
    const [status, setStatus] = useState<'IDLE' | 'SEARCHING' | 'WATCHING' | 'BLOCKED'>('IDLE');

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (!query.trim()) return;

        const q = query.trim();
        setActiveKeyword(q);
        setUrl(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`);
        setStatus('SEARCHING');
    };

    const handleReset = () => {
        setActiveKeyword(null);
        setUrl(null);
        setQuery('');
        setStatus('IDLE');
    };

    useEffect(() => {
        const webview = webviewRef.current;
        if (!webview) return;

        const onDidFinishLoad = () => {
            // 1. Inject Aggressive CSS
            webview.insertCSS(`
                /* Aggressive Shorts Hiding (Persistent) */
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
                /* Ensure video is centralized if sidebar is gone in watch mode */
                body[video-id] #primary { max-width: 100% !important; margin: 0 auto !important; }
                body[video-id] #columns { max-width: 1200px !important; margin: 0 auto !important; }
             `);

            // 2. Inject JavaScript Watchdog (Shorts-Only)
            const watchdogScript = `
                (function() {
                    const blockShorts = () => {
                        // URL Check: Only block if it is explicitly a Short
                        if (window.location.pathname.startsWith('/shorts/')) {
                            console.warn("[SafeViewer] Shorts URL Intercepted");
                            window.stop();
                            window.history.back();
                            return;
                        }

                        // Element Removal: Keep cleaning up Shorts elements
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
            const destUrl = e.url;

            // Block ONLY Shorts path
            if (destUrl.includes('/shorts/')) {
                setStatus('BLOCKED');
                webview.stop();
                setTimeout(() => {
                    // Go back if it was an internal nav, or just reload search
                    webview.goBack();
                    setStatus('WATCHING'); // Resume normal status
                }, 800);
                return;
            }

            // Update status based on destination for UI feedback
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
        <div className="w-full h-full flex flex-col bg-black text-white animate-fadeIn">
            {/* Header / Control Bar */}
            <div className="h-16 border-b border-zinc-800 flex items-center px-6 justify-between bg-zinc-900/50 backdrop-blur-md z-10">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 text-red-500">
                        <ShieldCheck size={18} />
                        <span className="font-black uppercase tracking-widest text-xs">Safe Viewer 2.0</span>
                    </div>
                    {activeKeyword && (
                        <div className="flex items-center gap-2 px-3 py-1 bg-zinc-800 rounded-full border border-zinc-700">
                            <Lock size={10} className="text-green-500" />
                            <span className="text-xs text-gray-300 font-mono">Focus: <span className="text-white font-bold">"{activeKeyword}"</span></span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {activeKeyword && (
                        <button
                            onClick={handleReset}
                            className="text-xs text-zinc-500 hover:text-white uppercase tracking-wider font-bold px-3 py-2 hover:bg-zinc-800 rounded transition-colors flex items-center gap-2"
                        >
                            <ArrowLeft size={12} /> New Search
                        </button>
                    )}
                </div>
            </div>

            {/* Main Area */}
            <div className="flex-1 relative overflow-hidden">
                {!activeKeyword ? (
                    // Search Mode
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-8">
                        <div className="w-20 h-20 bg-red-900/10 rounded-3xl flex items-center justify-center border border-red-500/20 mb-8 animate-pulse text-red-500">
                            <Search size={40} />
                        </div>
                        <h2 className="text-3xl font-black uppercase tracking-tighter mb-2">Search with <span className="text-red-500">Intention</span></h2>
                        <p className="text-zinc-500 mb-10 max-w-md text-center text-sm">The algorithm is neutralized. Feeds, Shorts, and Recommendations are disabled. Only what you seek will be found.</p>

                        <form onSubmit={handleSearch} className="w-full max-w-xl relative group">
                            <div className="absolute inset-0 bg-red-500/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity rounded-full" />
                            <div className="relative flex items-center bg-zinc-900 border border-zinc-800 rounded-full p-2 transition-colors focus-within:border-red-500/50">
                                <Search size={20} className="ml-4 text-zinc-500" />
                                <input
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Enter search keyword..."
                                    className="flex-1 bg-transparent border-none px-4 py-3 text-lg font-medium text-white placeholder:text-zinc-700 focus:ring-0 outline-none"
                                    autoFocus
                                />
                                <button type="submit" className="bg-red-600 hover:bg-red-500 text-white px-6 py-3 rounded-full font-bold uppercase tracking-wide text-xs transition-transform active:scale-95">
                                    Engage
                                </button>
                            </div>
                        </form>
                    </div>
                ) : (
                    // Webview Container
                    <div className="w-full h-full relative bg-white">
                        {status === 'BLOCKED' && (
                            <div className="absolute inset-0 z-50 bg-black/90 backdrop-blur flex items-center justify-center flex-col animate-in fade-in zoom-in duration-300">
                                <AlertTriangle size={48} className="text-red-500 mb-4" />
                                <h3 className="text-xl font-bold text-white uppercase tracking-widest">Distraction Intercepted</h3>
                                <p className="text-zinc-500 mt-2">Returning to safety...</p>
                            </div>
                        )}
                        <webview
                            ref={webviewRef}
                            src={url || ''}
                            className="w-full h-full"
                        // allowpopups="false" // Not a valid React prop for webview tag mostly, handled by main process if strictly needed.
                        />
                    </div>
                )}
            </div>
        </div>
    );
};
