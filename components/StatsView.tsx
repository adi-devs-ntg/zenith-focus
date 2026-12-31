import React from 'react';
import { UserStats } from '../types';
import { BarChart, BarChart2, Calendar, Award, Zap, Timer, TrendingUp } from 'lucide-react';

export const StatsView: React.FC<{ stats: UserStats; todayFocusSeconds: number }> = ({ stats }) => {
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

  // Helper to get dates for the last N days
  const getLastNDays = (n: number) => {
    const result = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      result.push(d.toISOString().split('T')[0]);
    }
    return result;
  };

  // Process data for Discipline Curve (Last 7 Days)
  const sessions = Array.isArray(stats?.sessions) ? stats.sessions : [];
  const last7Days = getLastNDays(7);
  const weeklyData = last7Days.map(date => {
    return sessions
      .filter(s => s.date === date)
      .reduce((acc, s) => acc + s.duration, 0);
  });

  const maxWeeklyFocus = Math.max(...weeklyData, 3600); // Minimum scale of 1 hour
  const graphPoints = weeklyData.map((val, i) => {
    const x = weeklyData.length > 1 ? (i / (weeklyData.length - 1)) * 600 : 0;
    const y = 200 - (val / maxWeeklyFocus) * 150; // Map focus to 50-200 Y range
    return { x, y };
  });

  const curvePath = graphPoints.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x},${p.y}`;
    // Simple line for tactical look, or could use bezier
    return `${acc} L ${p.x},${p.y}`;
  }, '');

  const areaPath = `${curvePath} L 600,250 L 0,250 Z`;

  // Process data for Temporal Consistency Heatmap (Last 28 Days)
  const last28Days = getLastNDays(28);
  const heatmapData = last28Days.map(date => {
    const total = stats.sessions
      .filter(s => s.date === date)
      .reduce((acc, s) => acc + s.duration, 0);

    // Calculate intensity level (0 to 3)
    if (total === 0) return 0;
    if (total < stats.dailyGoalSeconds / 2) return 1;
    if (total < stats.dailyGoalSeconds) return 2;
    return 3;
  });

  const getIntensityColor = (level: number) => {
    switch (level) {
      case 1: return 'bg-neon opacity-30';
      case 2: return 'bg-neon opacity-60';
      case 3: return 'bg-neon opacity-100 shadow-[0_0_10px_rgba(163,230,53,0.3)]';
      default: return 'bg-[#0a0a0a]';
    }
  };

  const [leaderboard, setLeaderboard] = React.useState<any[]>([]);


  React.useEffect(() => {
    // Mock Leaderboard for Local Mode
    const mockData = [
      { name: 'Vanguard Operator (You)', total_focus_seconds: stats.totalFocusSeconds, current: true },
      { name: 'System Alpha', total_focus_seconds: 180000, current: false },
      { name: 'Unit 734', total_focus_seconds: 145000, current: false },
      { name: 'Echo Base', total_focus_seconds: 90000, current: false },
      { name: 'Novice Unit', total_focus_seconds: 3600, current: false }
    ];

    setLeaderboard(mockData.sort((a, b) => b.total_focus_seconds - a.total_focus_seconds).map((p) => ({
      name: p.name,
      xp: `${(p.total_focus_seconds / 3600).toFixed(1)}h`,
      current: p.current
    })));
  }, [stats.totalFocusSeconds]);

  return (
    <div className="flex flex-col gap-8 max-w-7xl mx-auto w-full animate-fadeIn">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Discipline Curve */}
        <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-6 md:p-8 rounded-sm">
          <div className="flex justify-between items-center mb-8">
            <span className="text-[10px] tracking-[0.2em] text-gray-500 font-bold uppercase">Discipline Curve</span>
            <span className="text-[8px] tracking-[0.1em] text-gray-400 font-bold uppercase">7-Day Progression</span>
          </div>
          <div className="h-48 md:h-64 flex items-end justify-between relative px-2">
            <svg viewBox="0 0 600 250" className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
              <defs>
                <linearGradient id="grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" style={{ stopColor: 'var(--accent)', stopOpacity: 0.2 }} />
                  <stop offset="100%" style={{ stopColor: '#000', stopOpacity: 0 }} />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#grad)" />
              <path d={curvePath} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

              {/* Points */}
              {graphPoints.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3" fill="var(--accent)" className={i === 6 ? 'animate-pulse' : ''} />
              ))}
            </svg>
            <div className="absolute inset-x-0 bottom-0 flex justify-between px-0 translate-y-6">
              {last7Days.map((date, i) => {
                const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
                return (
                  <span key={date} className="text-[8px] text-gray-700 font-bold">{dayName}</span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Heatmap */}
        <div className="bg-[#0a0a0a] border border-[#1a1a1a] p-6 md:p-8 rounded-sm">
          <div className="flex justify-between items-center mb-8">
            <span className="text-[10px] tracking-[0.2em] text-gray-500 font-bold uppercase">Temporal Consistency</span>
            <span className="text-[8px] tracking-[0.1em] text-gray-400 font-bold uppercase">Focus Heatmap (28D)</span>
          </div>
          <div className="flex justify-between mt-8 text-[8px] text-gray-700 font-bold uppercase tracking-widest">
            <span>Less Focused</span>
            <div className="flex gap-1 items-center">
              <div className="w-2 h-2 bg-[#0a0a0a] border border-[#1a1a1a]" />
              <div className="w-2 h-2 bg-neon opacity-30" />
              <div className="w-2 h-2 bg-neon opacity-60" />
              <div className="w-2 h-2 bg-neon" />
            </div>
            <span>High Discipline</span>
          </div>
        </div>
      </div>

      {/* Global Standing */}
      <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm overflow-hidden">
        <div className="p-6 border-b border-[#1a1a1a]">
          <span className="text-[10px] tracking-[0.3em] text-gray-500 font-bold uppercase">The Vanguard: Global Standing</span>
        </div>
        <div className="divide-y divide-[#151515]">
          {leaderboard.map((u, i) => (
            <div key={u.name} className={`p-6 md:p-8 flex justify-between items-center transition-colors ${u.current ? 'bg-white/5 border-l-2 border-l-neon' : 'hover:bg-white/[0.02]'}`}>
              <div className="flex items-center gap-6 md:gap-8">
                <span className="text-[10px] font-bold text-gray-700 font-mono">{(i + 1).toString().padStart(2, '0')}</span>
                <div>
                  <h4 className={`text-sm font-bold tracking-tight ${u.current ? 'text-white' : 'text-gray-400'}`}>{u.name}</h4>
                  <span className="text-[8px] text-gray-600 font-bold uppercase tracking-widest">Discipline Score Alpha</span>
                </div>
              </div>
              <span className="text-xs font-bold font-mono text-gray-500 tracking-tighter">{u.xp} XP</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};