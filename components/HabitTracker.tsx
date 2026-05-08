import React, { useState } from 'react';
import { Habit, UserStats } from '../types';
import { Check, Plus, Trash2, X, Lock, Zap, Maximize2 } from 'lucide-react';
import { getTodayDateString } from '../utils/storage';

interface HabitTrackerProps {
  stats: UserStats;
  onUpdateHabits: (habits: Habit[]) => void;
  onToggleHabitWidget?: () => void;
}

const PRESET_COLORS = [
  '#ef4444', // Red
  '#f59e0b', // Amber
  '#a3e635', // Neon
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#94a3b8', // Slate
];

export const HabitTracker: React.FC<HabitTrackerProps> = ({ stats, onUpdateHabits, onToggleHabitWidget }) => {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitGoal, setNewHabitGoal] = useState(25);

  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const currentMonthHabits = stats.habits || [];

  const toggleDay = (habitId: string, day: number) => {
    const today = getTodayDateString();
    const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    // Restriction Logic: Only allow toggling for today
    if (dateStr !== today) {
      console.log("[Habit_Engine] Access Denied: Marking only permitted for current solar cycle.");
      return;
    }

    const newHabits = currentMonthHabits.map(h => {
      if (h.id === habitId) {
        const newRecords = { ...h.records };
        newRecords[dateStr] = !newRecords[dateStr];
        return { ...h, records: newRecords };
      }
      return h;
    });
    onUpdateHabits(newHabits);
  };

  const updateHabitColor = (habitId: string, color: string) => {
    const newHabits = currentMonthHabits.map(h =>
      h.id === habitId ? { ...h, color } : h
    );
    onUpdateHabits(newHabits);
    setEditingHabitId(null);
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) return;
    const newHabit: Habit = {
      id: Math.random().toString(36).substr(2, 9),
      name: newHabitName,
      goal: newHabitGoal,
      color: PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)],
      records: {}
    };
    onUpdateHabits([...(stats.habits || []), newHabit]);
    setNewHabitName('');
    setIsAdding(false);
  };

  const handleDeleteHabit = (id: string) => {
    if (confirm('Are you sure you want to delete this habit?')) {
      onUpdateHabits(currentMonthHabits.filter(h => h.id !== id));
    }
  };



  return (
    <div className="w-full h-full overflow-y-auto pb-24 px-4 pt-2 animate-fadeIn font-mono bg-transparent text-gray-400">
      {/* Top Header Section */}
      <div className="flex justify-between items-end mb-8 border-b border-white/5 pb-6">
        <h1 className="text-3xl font-black uppercase tracking-widest text-white shadow-glow-sm">
          Habit Engine
        </h1>
        
        <div className="flex items-center gap-6 pb-1">
          <button
            onClick={() => onToggleHabitWidget?.()}
            className="flex items-center gap-2 px-4 py-2 border border-white/10 text-gray-500 hover:text-neon hover:border-neon transition-all group"
            title="Pop out Habit Widget"
          >
            <Zap size={14} className="group-hover:animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-widest">Pop Out</span>
          </button>
          <button
            onClick={() => setIsAdding(!isAdding)}
            className="text-sm font-black tracking-widest text-neon border border-neon/30 px-6 py-2 hover:bg-neon/10 hover:border-neon hover:shadow-glow-sm transition-all uppercase rounded-sm"
          >
            + Add Protocol
          </button>
          <div className="text-sm font-black text-gray-500 uppercase tracking-widest border-s border-white/10 pl-6 h-8 flex items-center">
            {new Date().getDate()} {months[selectedMonth]} {selectedYear}
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-12 gap-6 pb-24 mt-8">
        {/* Main Habits Table - Full Width */}
        <div className="col-span-12 bg-transparent border border-white/5 overflow-x-auto scrollbar-hide">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="bg-transparent border-b border-white/5">
                <th className="p-6 text-xl font-black uppercase tracking-[0.4em] text-white border-r border-[#1a1a1a] sticky left-0 bg-transparent z-10 w-[320px] backdrop-blur-md">
                  <span>HABITS</span>
                </th>
                <th className="p-6 text-lg font-black uppercase tracking-[0.3em] text-gray-400 border-r border-[#1a1a1a] text-center w-[120px]">Quota</th>
                {[...Array(daysInMonth)].map((_, i) => (
                  <th key={i} className="p-2 text-base font-black text-center border-r border-white/[0.03] min-w-[38px] text-white hover:text-neon transition-colors">{(i + 1).toString().padStart(2, '0')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isAdding && (
                <tr className="bg-white/5 border-b border-white/10">
                  <td className="p-4 border-r border-[#1a1a1a] sticky left-0 bg-black/40 backdrop-blur-md z-10">
                    <form id="add-habit-form" onSubmit={handleAddHabit} className="flex gap-4 items-center justify-between">
                      <input
                        type="text"
                        value={newHabitName}
                        onChange={e => setNewHabitName(e.target.value)}
                        placeholder="NEW PROTOCOL..."
                        className="flex-1 bg-transparent border-b border-white/20 text-white font-bold uppercase text-sm p-3 outline-none focus:border-neon"
                        autoFocus
                      />
                      <div className="flex gap-1">
                        <button type="submit" className="p-2 bg-neon text-black rounded-sm hover:opacity-90"><Check size={14} /></button>
                        <button type="button" onClick={() => setIsAdding(false)} className="p-2 text-gray-500 hover:text-white"><X size={14} /></button>
                      </div>
                    </form>
                  </td>
                  <td className="p-2 border-r border-[#1a1a1a] align-middle">
                    <input
                      type="number"
                      value={newHabitGoal}
                      onChange={e => setNewHabitGoal(Number(e.target.value))}
                      form="add-habit-form"
                      className="w-full bg-transparent border-b border-white/20 text-neon font-mono font-bold text-sm p-2 outline-none text-center focus:border-neon"
                    />
                  </td>
                  <td colSpan={daysInMonth} className="p-6 text-sm text-gray-500 font-black uppercase tracking-[0.2em] text-center">
                    Initializing New Protocol...
                  </td>
                </tr>
              )}
              {currentMonthHabits.map((habit) => (
                <tr key={habit.id} className="group border-b border-[#1a1a1a] hover:bg-white/[0.02] transition-colors relative">
                  <td className="p-6 text-lg font-bold border-r border-[#1a1a1a] whitespace-nowrap uppercase tracking-widest text-white sticky left-0 bg-black/20 backdrop-blur-lg group-hover:bg-black/40 z-10 transition-colors">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <button
                            onClick={() => setEditingHabitId(editingHabitId === habit.id ? null : habit.id)}
                            className="w-5 h-5 rounded-full hover:ring-2 hover:ring-white/20 transition-all shadow-[0_0_8px_rgba(0,0,0,0.5)] cursor-pointer"
                            style={{ backgroundColor: habit.color }}
                          />
                          {editingHabitId === habit.id && (
                            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 z-[100] bg-[#0d0d0d] border border-white/10 p-2 grid grid-cols-3 gap-1 shadow-2xl animate-scaleIn origin-left min-w-[100px]">
                              {PRESET_COLORS.map(c => (
                                <button
                                  key={c}
                                  onClick={() => updateHabitColor(habit.id, c)}
                                  className="w-6 h-6 rounded-full border border-white/5 hover:scale-110 transition-transform"
                                  style={{ backgroundColor: c }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <span className="truncate max-w-[220px]">{habit.name}</span>
                      </div>
                      <button
                        onClick={() => handleDeleteHabit(habit.id)}
                        className="opacity-0 group-hover:opacity-100 p-2 text-gray-700 hover:text-red-500 transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                  <td className="p-6 text-base font-mono font-bold text-center border-r border-[#1a1a1a] text-gray-400">{habit.goal}</td>
                  {[...Array(daysInMonth)].map((_, i) => {
                    const day = i + 1;
                    const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const isCompleted = habit.records[dateStr];
                    const isToday = dateStr === getTodayDateString();

                    return (
                      <td
                        key={i}
                        onClick={() => toggleDay(habit.id, day)}
                        className={`p-1 border-r border-white/[0.03] text-center transition-all duration-300 
                          ${!isCompleted ? 'hover:bg-white/5' : ''} 
                          ${!isToday ? 'cursor-not-allowed' : 'cursor-pointer relative group/cell'}
                          ${!isToday && !isCompleted ? 'opacity-40 grayscale-[0.5]' : ''}
                        `}
                      >
                        {isCompleted ? (
                          <div className="w-full h-full min-h-[32px] flex items-center justify-center rounded-sm">
                            <Check size={14} style={{ color: habit.color, filter: `drop-shadow(0 0 3px ${habit.color})` }} strokeWidth={4} />
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center min-h-[32px]">
                            {isToday ? (
                              <div className="w-1.5 h-1.5 bg-white/20 mx-auto rounded-full group-hover/cell:scale-150 group-hover/cell:bg-white transition-all" />
                            ) : (
                              <Lock size={8} className="text-gray-700" />
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>


      </div>
    </div >
  );
};
