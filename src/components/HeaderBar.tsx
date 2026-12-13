'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock, Unlock, CloudSun, Moon } from 'lucide-react';

interface HeaderBarProps {
  isLocked: boolean;
  onToggleLock: () => void;
  onStartScreensaver: () => void;
}

export function HeaderBar({ isLocked, onToggleLock, onStartScreensaver }: HeaderBarProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const lat = process.env.NEXT_PUBLIC_LATITUDE || '39.6873';
  const lon = process.env.NEXT_PUBLIC_LONGITUDE || '-74.2565';

  const { data: weather } = useQuery({
    queryKey: ['weather', lat, lon],
    queryFn: async () => {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&temperature_unit=fahrenheit`
      );
      if (!res.ok) throw new Error('Weather fetch failed');
      return res.json();
    },
    refetchInterval: 1000 * 60 * 15,
  });

  const temp = weather?.current_weather?.temperature;

  return (
    <header className="flex items-center justify-between px-8 py-5 bg-slate-900 border-b border-slate-800">
      <div>
        <div className="text-4xl font-extrabold text-white tracking-tight">
          {now ? now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
        </div>
        <div className="text-slate-400 text-lg font-medium">
          {now ? now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
        </div>
      </div>

      <div className="flex items-center gap-4">
        {temp !== undefined && (
          <div className="flex items-center gap-2 bg-slate-800 px-5 py-3 rounded-2xl border border-slate-700">
            <CloudSun className="w-7 h-7 text-amber-400" />
            <span className="text-2xl font-bold text-white">{Math.round(temp)}°F</span>
          </div>
        )}

        <button
          onClick={onStartScreensaver}
          title="Sleep Screen"
          className="p-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl border border-slate-700"
        >
          <Moon className="w-6 h-6" />
        </button>

        <button
          onClick={onToggleLock}
          className={`flex items-center gap-2 px-5 py-4 rounded-2xl font-bold text-lg border ${
            isLocked
              ? 'bg-slate-800 text-slate-300 border-slate-700'
              : 'bg-amber-600 text-white border-amber-500'
          }`}
        >
          {isLocked ? <Lock className="w-6 h-6" /> : <Unlock className="w-6 h-6" />}
          {isLocked ? 'Locked' : 'Parent Mode'}
        </button>
      </div>
    </header>
  );
}
