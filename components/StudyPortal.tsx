import React, { useState } from 'react';
import { Youtube, Search, Play, BookOpen, ExternalLink, AlertTriangle } from 'lucide-react';

interface StudyPortalProps {
    isActive: boolean;
}

export const StudyPortal: React.FC<StudyPortalProps> = ({ isActive }) => {
    const [videoUrl, setVideoUrl] = useState('');
    const [currentVideoId, setCurrentVideoId] = useState('jfKfPfyJRdk'); // Default: Lofi Girl

    const handleLoadVideo = (e: React.FormEvent) => {
        e.preventDefault();
        // Extract video ID from URL
        let vidId = '';
        if (videoUrl.includes('v=')) {
            vidId = videoUrl.split('v=')[1].split('&')[0];
        } else if (videoUrl.includes('youtu.be/')) {
            vidId = videoUrl.split('youtu.be/')[1];
        } else {
            // Assume input IS the ID if it's short, or handle query
            vidId = videoUrl;
        }

        if (vidId) {
            setCurrentVideoId(vidId);
            setVideoUrl('');
        }
    };

    const PRESETS = [
        { id: 'jfKfPfyJRdk', title: 'Lofi Girl - Study Beats' },
        { id: '4xDzrJKXOOY', title: 'Synthwave - Focus' },
        { id: '5qap5aO4i9A', title: 'Mozart for Brain Power' },
        { id: 'WDXPJWIgX-o', title: 'Coding Mode - Dark Ambient' },
    ];

    return (
        <div className="h-full flex flex-col gap-6 animate-fadeIn">
            {/* Header */}
            <div className="flex justify-between items-end border-b border-[#1a1a1a] pb-4">
                <div>
                    <h2 className="text-2xl font-black uppercase tracking-tighter italic text-white flex items-center gap-3">
                        <Youtube className="text-red-500" size={28} />
                        Study_Uplink
                    </h2>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1">
                        Authorized Educational Subroutine // WatchDog Protocol Exception
                    </p>
                </div>
                <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-[9px] font-bold uppercase tracking-wider text-green-500">Secure Connection</span>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 grid grid-cols-12 gap-6 min-h-0">

                {/* Left: Video Player */}
                <div className="col-span-12 lg:col-span-8 flex flex-col gap-4">
                    <div className="flex-1 bg-black border border-[#1a1a1a] rounded-sm relative group overflow-hidden shadow-2xl">
                        <iframe
                            width="100%"
                            height="100%"
                            src={`https://www.youtube.com/embed/${currentVideoId}?autoplay=1&rel=0&modestbranding=1`}
                            title="YouTube video player"
                            frameBorder="0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            className="absolute inset-0 w-full h-full opacity-90 group-hover:opacity-100 transition-opacity"
                        ></iframe>

                        {/* Overlay if checking active status (optional) */}
                        {!isActive && (
                            <div className="absolute top-4 right-4 bg-black/80 backdrop-blur border border-white/10 px-3 py-1.5 rounded-sm">
                                <span className="text-[8px] font-bold uppercase tracking-widest text-gray-400">Focus Mode Inactive</span>
                            </div>
                        )}
                    </div>

                    {/* Input Bar */}
                    <form onSubmit={handleLoadVideo} className="flex gap-2">
                        <div className="flex-1 relative">
                            <input
                                type="text"
                                value={videoUrl}
                                onChange={(e) => setVideoUrl(e.target.value)}
                                placeholder="INPUT_YOUTUBE_URL_OR_ID..."
                                className="w-full bg-[#0a0a0a] border border-[#1a1a1a] pl-10 pr-4 py-3 text-[10px] font-bold uppercase tracking-widest text-white outline-none focus:border-white/30 transition-all placeholder:text-gray-700"
                            />
                            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600" />
                        </div>
                        <button
                            type="submit"
                            className="px-6 border border-[#1a1a1a] bg-white/5 hover:bg-white/10 text-white hover:border-white/30 transition-all flex items-center gap-2"
                        >
                            <Play size={14} className="fill-current" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Load</span>
                        </button>
                    </form>
                </div>

                {/* Right: Presets & Info */}
                <div className="col-span-12 lg:col-span-4 flex flex-col gap-4">
                    <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-5 rounded-sm flex-1 flex flex-col">
                        <div className="flex items-center gap-2 mb-4 text-gray-500">
                            <BookOpen size={14} />
                            <span className="text-[9px] font-bold uppercase tracking-[0.2em]">Quick_Access_Channels</span>
                        </div>

                        <div className="flex flex-col gap-2 overflow-y-auto max-h-[400px] scrollbar-hide">
                            {PRESETS.map((video) => (
                                <button
                                    key={video.id}
                                    onClick={() => setCurrentVideoId(video.id)}
                                    className={`p-3 text-left border transition-all group flex items-start gap-3 ${currentVideoId === video.id ? 'bg-white/10 border-white/20 text-white' : 'bg-transparent border-[#1a1a1a] text-gray-600 hover:border-white/10 hover:text-gray-300'}`}
                                >
                                    <div className="relative w-16 h-10 bg-black shrink-0 overflow-hidden border border-white/5">
                                        <img
                                            src={`https://img.youtube.com/vi/${video.id}/mqdefault.jpg`}
                                            className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity"
                                        />
                                        {currentVideoId === video.id && (
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                                <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="text-[9px] font-bold uppercase tracking-wider leading-tight mb-1 group-hover:text-neon transition-colors">{video.title}</span>
                                        <span className="text-[7px] font-mono opacity-50">ID: {video.id}</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="bg-[#0a0a0a] border border-red-900/20 p-4 rounded-sm">
                        <div className="flex items-center gap-2 mb-2 text-red-500/80">
                            <AlertTriangle size={12} />
                            <span className="text-[8px] font-bold uppercase tracking-[0.2em]">Usage Protocol</span>
                        </div>
                        <p className="text-[8px] text-gray-500 leading-relaxed uppercase tracking-wide">
                            Access to YouTube is restricted to educational content only. WatchDog monitors dwell time and content patterns. Diverting to entertainment streams will result in immediate trust score penalization.
                        </p>
                    </div>
                </div>

            </div>
        </div>
    );
};
