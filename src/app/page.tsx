'use client';

import { useState, useEffect } from 'react';
import { useRealtimeSync } from '@/hooks/useDashboardData';
import { HeaderBar } from '@/components/HeaderBar';
import { CalendarView, ChoresView, MealsView, GroceryView } from '@/components/DashboardViews';
import { PinModal, BurnInScreensaver } from '@/components/KioskOverlays';
import { Calendar, CheckSquare, Utensils, ShoppingCart } from 'lucide-react';
import { ChoreBoard } from '@/components/ChoreBoard';
import { CalendarBoard } from '@/components/CalendarBoard';
import { MealieBoard } from '@/components/MealieBoard';

type Tab = 'calendar' | 'chores' | 'meals' | 'groceries';

export default function DashboardPage() {
  useRealtimeSync();

  const [tab, setTab] = useState<Tab>('calendar');
  const [isLocked, setIsLocked] = useState(true);
  const [pinOpen, setPinOpen] = useState(false);
  const [screensaver, setScreensaver] = useState(false);

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    const resetTimer = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => setScreensaver(true), 1000 * 60 * 10);
    };
    window.addEventListener('pointerdown', resetTimer);
    resetTimer();
    return () => {
      window.removeEventListener('pointerdown', resetTimer);
      clearTimeout(timeout);
    };
  }, []);

  const handleLockToggle = () => {
    if (isLocked) {
      setPinOpen(true);
    } else {
      setIsLocked(true);
    }
  };

  const navItems: { id: Tab; label: string; icon: any; activeColor: string }[] = [
    { id: 'calendar', label: 'Calendar', icon: Calendar, activeColor: 'bg-[#E07A5F] text-white shadow-sm' },
    { id: 'chores', label: 'Chores', icon: CheckSquare, activeColor: 'bg-[#81B29A] text-white shadow-sm' },
    { id: 'meals', label: 'Meals', icon: Utensils, activeColor: 'bg-amber-500 text-white shadow-sm' },
    { id: 'groceries', label: 'Groceries', icon: ShoppingCart, activeColor: 'bg-[#3D405B] text-white shadow-sm' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5]">
      <HeaderBar
        isLocked={isLocked}
        onToggleLock={handleLockToggle}
        onStartScreensaver={() => setScreensaver(true)}
      />

      <nav className="grid grid-cols-4 gap-3 px-4 py-3 bg-white/60 border-b border-stone-200/70">
        {navItems.map(({ id, label, icon: Icon, activeColor }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center justify-center gap-3 py-3.5 rounded-2xl text-2xl font-bold transition ${
              tab === id
                ? activeColor
                : 'bg-white text-stone-500 border border-stone-200/80 hover:text-stone-800 hover:bg-stone-50'
            }`}
          >
            <Icon className="w-6 h-6" />
            {label}
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto pb-24">
        {tab === 'calendar' && <CalendarBoard />}
        {tab === 'chores' && <ChoreBoard isLocked={isLocked} />}
        {tab === 'meals' && <MealieBoard />}
        {tab === 'groceries' && <GroceryView />}
      </main>

      <PinModal
        open={pinOpen}
        onSuccess={() => {
          setIsLocked(false);
          setPinOpen(false);
        }}
        onClose={() => setPinOpen(false)}
      />

      <BurnInScreensaver active={screensaver} onWake={() => setScreensaver(false)} />
    </div>
  );
}