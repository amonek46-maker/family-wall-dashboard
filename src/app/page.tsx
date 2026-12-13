'use client';

import { useState, useEffect } from 'react';
import { useRealtimeSync } from '@/hooks/useDashboardData';
import { HeaderBar } from '@/components/HeaderBar';
import { CalendarView, ChoresView, MealsView, GroceryView } from '@/components/DashboardViews';
import { PinModal, BurnInScreensaver } from '@/components/KioskOverlays';
import { Calendar, CheckSquare, Utensils, ShoppingCart } from 'lucide-react';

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

  const navItems: { id: Tab; label: string; icon: any }[] = [
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'chores', label: 'Chores', icon: CheckSquare },
    { id: 'meals', label: 'Meals', icon: Utensils },
    { id: 'groceries', label: 'Groceries', icon: ShoppingCart },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-950">
      <HeaderBar
        isLocked={isLocked}
        onToggleLock={handleLockToggle}
        onStartScreensaver={() => setScreensaver(true)}
      />

      <nav className="grid grid-cols-4 gap-3 px-8 py-4 bg-slate-900/60 border-b border-slate-800">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center justify-center gap-3 py-4 rounded-2xl text-xl font-bold transition ${
              tab === id
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                : 'bg-slate-800/80 text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="w-6 h-6" />
            {label}
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto pb-24">
        {tab === 'calendar' && <CalendarView />}
        {tab === 'chores' && <ChoresView isLocked={isLocked} />}
        {tab === 'meals' && <MealsView isLocked={isLocked} />}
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
