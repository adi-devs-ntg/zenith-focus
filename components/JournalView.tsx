import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { PenTool, Calendar, Clock, Smile, Meh, Frown, Angry, Zap, Heart, Camera, Tag, Save, X, Plus, PencilLine } from 'lucide-react';
import { JournalEntry } from '../types';

interface JournalViewProps {
  onSave: (entry: Omit<JournalEntry, 'id' | 'timestamp'>) => void;
  onCancel: () => void;
}

const MOODS = [
  { icon: Smile, label: 'Excellent', color: 'text-green-400', bg: 'bg-green-400/10' },
  { icon: Meh, label: 'Neutral', color: 'text-yellow-400', bg: 'bg-yellow-400/10' },
  { icon: Frown, label: 'Melancholy', color: 'text-blue-400', bg: 'bg-blue-400/10' },
  { icon: Angry, label: 'Aggressive', color: 'text-red-400', bg: 'bg-red-400/10' },
  { icon: Zap, label: 'Electric', color: 'text-purple-400', bg: 'bg-purple-400/10' },
];

export const JournalView: React.FC<JournalViewProps> = ({ onSave, onCancel }) => {
  const [feeling, setFeeling] = useState('');
  const [selectedMood, setSelectedMood] = useState('Neutral');
  const [gratitude, setGratitude] = useState(['', '', '']);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const handleGratitudeChange = (index: number, value: string) => {
    const newGratitude = [...gratitude];
    newGratitude[index] = value;
    setGratitude(newGratitude);
  };

  const handleSave = () => {
    onSave({
      date: new Date().toISOString().split('T')[0],
      feeling,
      mood: selectedMood,
      gratitude,
      notes,
      tags
    });
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full h-full text-white p-8 overflow-y-auto no-scrollbar scroll-smooth"
    >
      {/* HEADER */}
      <div className="flex items-center gap-6 mb-10">
        <div className="w-16 h-16 bg-white/[0.03] border border-white/10 rounded-2xl flex items-center justify-center shadow-2xl">
          <PencilLine size={32} className="text-white" />
        </div>
        <div>
          <h1 className="text-5xl font-black uppercase tracking-[0.25em] leading-none mb-2">JOURNAL ENTRY</h1>
          <p className="text-[10px] font-bold text-gray-500 tracking-[0.4em] uppercase">NEURAL INTERFACE: ACTIVE_REFLECTION</p>
        </div>
      </div>

      {/* STAMP BAR */}
      <div className="w-full border border-white/10 bg-black/60 rounded-xl p-4 mb-12 flex items-center justify-between font-mono text-sm tracking-[0.1em] text-gray-400 px-10 shadow-inner">
        <div className="flex items-center gap-4">
          <span className="text-white font-black uppercase text-[10px] tracking-widest opacity-40">DATE:</span>
          <span className="text-gray-300 font-bold uppercase">{currentTime.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
        </div>
        <div className="w-[1px] h-4 bg-white/10"></div>
        <div className="flex items-center gap-4">
          <span className="text-white font-black uppercase text-[10px] tracking-widest opacity-40">TIME:</span>
          <span className="text-gray-300 font-bold uppercase">{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <div className="w-[1px] h-4 bg-white/10"></div>
        <div className="flex items-center gap-4">
          <span className="text-white font-black uppercase text-[10px] tracking-widest opacity-40">STATUS:</span>
          <span className="text-neon font-black uppercase animate-pulse">RECORDING...</span>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-12">
        {/* LEFT COLUMN: REFLECTION */}
        <div className="col-span-5 space-y-12">
          <section className="bg-white/[0.01] border border-white/5 p-8 rounded-3xl">
            <h2 className="text-[11px] font-black uppercase tracking-[0.4em] text-gray-500 mb-8 flex items-center gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-neon"></span>
              DAILY REFLECTION
            </h2>
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-xs font-black text-gray-400 uppercase tracking-widest">How am I feeling today?</label>
                <textarea 
                  value={feeling}
                  onChange={(e) => setFeeling(e.target.value)}
                  className="w-full h-32 bg-black/40 border border-white/5 p-5 rounded-2xl outline-none focus:border-neon/30 transition-all resize-none text-[15px] font-medium leading-relaxed shadow-inner placeholder:text-gray-800"
                  placeholder="ANALYZE CURRENT EMOTIONAL STATE..."
                />
              </div>
              
              <div className="flex items-center justify-between pt-4">
                {MOODS.map((mood) => (
                  <button
                    key={mood.label}
                    onClick={() => setSelectedMood(mood.label)}
                    className={`p-4 rounded-2xl border transition-all duration-300 ${
                      selectedMood === mood.label 
                        ? `${mood.bg} ${mood.color} border-current shadow-[0_0_25px_rgba(255,255,255,0.05)] scale-110` 
                        : 'bg-white/[0.02] border-white/5 text-gray-600 hover:text-white hover:border-white/20'
                    }`}
                    title={mood.label}
                  >
                    <mood.icon size={22} />
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="bg-white/[0.01] border border-white/5 p-8 rounded-3xl">
            <h2 className="text-[11px] font-black uppercase tracking-[0.4em] text-gray-500 mb-8 flex items-center gap-3">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              GRATITUDE JOURNAL
            </h2>
            <div className="space-y-8">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-6 group">
                  <span className="text-2xl font-black font-mono text-white/5 group-hover:text-neon transition-colors duration-500">{i + 1}</span>
                  <input 
                    type="text"
                    value={gratitude[i]}
                    onChange={(e) => handleGratitudeChange(i, e.target.value)}
                    className="flex-1 bg-transparent border-b border-white/5 py-3 outline-none focus:border-neon transition-all text-[15px] font-bold uppercase tracking-wider placeholder:text-gray-800"
                    placeholder="ENTER COGNITIVE ANCHOR..."
                  />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: BRAIN DUMP */}
        <div className="col-span-7">
          <div className="h-full bg-[#070707] border border-white/5 rounded-[40px] p-12 relative flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-10">
              <h2 className="text-[11px] font-black uppercase tracking-[0.4em] text-gray-500 flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-white/20"></span>
                FREELY WRITE YOUR THOUGHTS
              </h2>
              <div className="flex gap-1">
                {[...Array(3)].map((_, i) => <div key={i} className="w-1 h-1 rounded-full bg-white/10"></div>)}
              </div>
            </div>
            
            <div className="flex-1 relative">
              {/* Paper Lines Effect */}
              <div className="absolute inset-0 pointer-events-none opacity-[0.02] select-none">
                {[...Array(25)].map((_, i) => (
                  <div key={i} className="w-full h-[48px] border-b border-white"></div>
                ))}
              </div>
              <textarea 
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-full bg-transparent outline-none resize-none text-[17px] font-medium leading-[48px] relative z-10 placeholder-gray-800"
                placeholder="Today was a day of... (Start typing your reflections here... The words are yours.)"
              />
            </div>

            <div className="mt-8 pt-8 border-t border-white/5 flex items-center justify-between opacity-40">
              <span className="text-[9px] font-black uppercase tracking-[0.2em]">END_OF_TRANSMISSION</span>
              <span className="text-[9px] font-black uppercase tracking-[0.2em] font-mono">{notes.length} CHARS_BUFFERED</span>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER ACTIONS */}
      <div className="mt-16 flex items-center justify-between pb-10">
        <div className="flex items-center gap-4">
          <button className="flex items-center gap-3 px-8 py-4 bg-white/[0.03] border border-white/5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 hover:border-white/20 transition-all active:scale-95 shadow-lg group">
            <Camera size={14} className="text-gray-400 group-hover:text-white transition-colors" /> 
            <span>ADD PHOTO</span>
          </button>
          <button className="flex items-center gap-3 px-8 py-4 bg-white/[0.03] border border-white/5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 hover:border-white/20 transition-all active:scale-95 shadow-lg group">
            <Tag size={14} className="text-gray-400 group-hover:text-white transition-colors" /> 
            <span>TAG_ENTRY</span>
          </button>
          
          <button className="flex items-center gap-4 px-8 py-4 bg-white/[0.03] border border-white/5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:border-neon/30 transition-all group shadow-lg">
             <div className="w-2 h-2 rounded-full bg-neon animate-pulse"></div>
              <span>CURRENT MOOD: <span className="text-neon/80">{selectedMood.toUpperCase()}</span></span>
          </button>
        </div>

        <div className="flex items-center gap-8">
          <button 
            onClick={onCancel}
            className="px-10 py-4 text-[11px] font-black uppercase tracking-[0.4em] text-gray-600 hover:text-red-500 transition-all active:scale-95"
          >
            CANCEL_BUFFER
          </button>
          <button 
            onClick={handleSave}
            className="flex items-center gap-4 px-12 py-5 bg-white text-black rounded-2xl text-[11px] font-black uppercase tracking-[0.4em] hover:bg-gray-100 transition-all active:scale-95 shadow-[0_0_40px_rgba(255,255,255,0.15)] group"
          >
            <Save size={18} className="group-hover:translate-y-[-2px] transition-transform" /> 
            <span>SAVE_REFLECTIONS</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
};
