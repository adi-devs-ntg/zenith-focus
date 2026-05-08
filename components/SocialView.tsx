import React, { useState } from 'react';

export const SocialView: React.FC = () => {
  const [messages] = useState([
    { role: 'onyx', content: 'Protocol initialized. How can I assist your deep work session today?' }
  ]);

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto w-full animate-fadeIn pt-12">
      <div className="text-center mb-12">
        <span className="text-[10px] tracking-[0.5em] text-gray-500 font-bold uppercase">Neural Motivational Interface</span>
      </div>

      <div className="flex-1 flex flex-col items-center">
        {messages.map((m, i) => (
          <div key={i} className="bg-[#0a0a0a] border border-[#1a1a1a] p-6 max-w-lg w-full rounded-sm">
            <span className="text-[8px] text-gray-600 font-bold uppercase tracking-widest block mb-2">Onyx . Mind</span>
            <p className="text-xs text-gray-200 leading-relaxed font-bold">{m.content}</p>
          </div>
        ))}
      </div>

      <div className="mt-auto pb-12 w-full flex gap-4">
        <input 
          placeholder="COMMUNICATE WITH AI CORE..." 
          className="flex-1 bg-transparent border border-[#222] px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-white outline-none focus:border-gray-500"
        />
        <button className="border border-white px-8 py-4 text-[10px] font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all">
          Execute
        </button>
      </div>
    </div>
  );
};