'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock, Unlock, Sun, Moon } from 'lucide-react';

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
      const base = ['https:/', 'api.' + 'open-meteo.com', 'v1', 'forecast'].join('/');
      const res = await fetch(
        `${base}?latitude=${lat}&longitude=${lon}&current_weather=true&temperature_unit=fahrenheit`
      );
      if (!res.ok) throw new Error('Weather fetch failed');
      return res.json();
    },
    refetchInterval: 1000 * 60 * 15,
  });

  const temp = weather?.current_weather?.temperature;

  return (
    <header className="flex items-center justify-between px-8 py-5 bg-white/90 backdrop-blur-md border-b border-stone-200/80">
      <div className="flex items-baseline gap-4">
        <div className="text-4xl font-extrabold text-stone-800 tracking-tight">
          {now ? now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '--:--'}
        </div>
        <div className="text-stone-500 text-xl font-medium">
          {now ? now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : ''}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {temp !== undefined && (
          <div className="flex items-center gap-2.5 bg-[#FAF8F5] px-5 py-3 rounded-2xl border border-stone-200 shadow-xs">
            <Sun className="w-6 h-6 text-amber-500" />
            <span className="text-2xl font-bold text-stone-800">{Math.round(temp)}°F</span>
          </div>
        )}

        <button
          onClick={onStartScreensaver}
          title="Sleep Screen"
          className="p-3.5 bg-[#FAF8F5] hover:bg-stone-100 text-stone-600 rounded-2xl border border-stone-200 transition"
        >
          <Moon className="w-6 h-6" />
        </button>

        <button
          onClick={onToggleLock}
          className={`flex items-center gap-2 px-5 py-3.5 rounded-2xl font-bold text-lg border transition shadow-xs ${
            isLocked
              ? 'bg-[#FAF8F5] text-stone-600 border-stone-200 hover:bg-stone-100'
              : 'bg-[#E07A5F] text-white border-[#E07A5F]'
          }`}
        >
          {isLocked ? <Lock className="w-5 h-5" /> : <Unlock className="w-5 h-5" />}
          {isLocked ? 'Locked' : 'Parent Mode'}
        </button>
      </div>
    </header>
  );
}
