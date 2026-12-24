'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import {
  useChores, useToggleChore, useAddChore,
  useMeals, useUpdateMeal, useGroceries, useAddGrocery, useToggleGrocery
} from '@/hooks/useDashboardData';
import { TouchKeyboard } from './TouchKeyboard';
import { CheckCircle2, Circle, Plus, Calendar as CalIcon, LogIn, UtensilsCrossed } from 'lucide-react';

const ASSIGNEE_BADGES: Record<string, string> = {
  Kids: 'bg-sky-100 text-sky-800 border-sky-200',
  Parents: 'bg-amber-100 text-amber-800 border-amber-200',
  Everyone: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const DAY_ACCENTS = [
  'border-l-[#E07A5F]',
  'border-l-[#81B29A]',
  'border-l-[#3D405B]',
  'border-l-[#F2CC8F]',
  'border-l-sky-500',
];

type UpcomingCalendarEvent = {
  id: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
};

export function CalendarView() {
  const supabase = createClient();

  const { data: events, isPending, error } = useQuery({
    queryKey: ['google-calendar'],
    staleTime: 0,
    queryFn: async () => {
      const timeMin = new Date().toISOString();
      const timeMax = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();
      const params = new URLSearchParams({ timeMin, timeMax });
      const res = await fetch(`/api/calendar?${params}`);
      const json = (await res.json()) as { events?: UpcomingCalendarEvent[]; error?: string };
      if (!res.ok) throw new Error(json.error || 'Could not load Google Calendar.');
      return (json.events || [])
        .sort((a, b) => {
          const aStart = a.start?.dateTime || (a.start?.date ? `${a.start.date}T00:00:00` : '');
          const bStart = b.start?.dateTime || (b.start?.date ? `${b.start.date}T00:00:00` : '');
          return new Date(aStart).getTime() - new Date(bStart).getTime();
        })
        .slice(0, 12);
    },
  });

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events',
        queryParams: { access_type: 'offline', prompt: 'consent' },
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  if (isPending) return <div className="p-8 text-slate-400 text-xl">Loading schedule...</div>;

  if (error || !events) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8">
        <CalIcon className="w-16 h-16 text-blue-400" />
        <h2 className="text-2xl font-bold text-white">{error ? error.message : 'Connect Family Google Calendar'}</h2>
        <button
          onClick={handleGoogleLogin}
          className="px-6 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-xl font-semibold flex items-center gap-3"
        >
          <LogIn className="w-6 h-6" /> Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-6">
      {events.length === 0 && <p className="text-slate-400 text-xl">No upcoming events found.</p>}
      {events.map((ev) => {
        const start = ev.start?.dateTime || ev.start?.date;
        const formatted = start
          ? new Date(ev.start?.date ? `${start}T00:00:00` : start).toLocaleString([], {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: ev.start?.date ? undefined : '2-digit',
              minute: ev.start?.date ? undefined : '2-digit',
            })
          : '';
        return (
          <div key={ev.id} className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl">
            <div className="text-blue-400 font-semibold text-sm">{formatted}</div>
            <div className="text-white text-xl font-bold mt-1">{ev.summary || 'Untitled Event'}</div>
          </div>
        );
      })}
    </div>
  );
}

export function ChoresView({ isLocked }: { isLocked: boolean }) {
  const { data: chores = [] } = useChores();
  const toggleChore = useToggleChore();
  const addChore = useAddChore();

  const [newTitle, setNewTitle] = useState('');
  const [assignee, setAssignee] = useState('Kids');
  const [kbOpen, setKbOpen] = useState(false);

  const handleCreate = () => {
    if (!newTitle.trim()) return;
    addChore.mutate({ title: newTitle.trim(), assignee });
    setNewTitle('');
    setKbOpen(false);
  };

  return (
    <div className="w-full px-4 py-4">
      {!isLocked && (
        <div className="flex gap-3 mb-6 bg-white p-3 rounded-3xl border border-stone-200/80 shadow-xs">
          <input
            type="text"
            value={newTitle}
            onFocus={() => setKbOpen(true)}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Tap to add a new family chore..."
            className="flex-1 bg-[#FAF8F5] border border-stone-200 rounded-2xl px-5 py-3.5 text-xl text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#81B29A]"
          />
          <select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="bg-[#FAF8F5] border border-stone-200 rounded-2xl px-4 py-3.5 text-2xl font-semibold text-stone-700"
          >
            <option>Kids</option>
            <option>Parents</option>
            <option>Everyone</option>
          </select>
          <button
            onClick={handleCreate}
            className="px-6 bg-[#81B29A] hover:bg-[#71a189] text-white rounded-2xl font-bold text-2xl flex items-center gap-2 shadow-xs transition"
          >
            <Plus className="w-5 h-5" /> Add
          </button>
        </div>
      )}

      <div className="space-y-3">
        {chores.map((chore: any) => {
          const badgeStyle = ASSIGNEE_BADGES[chore.assignee] || 'bg-stone-100 text-stone-700 border-stone-200';
          return (
            <button
              key={chore.id}
              onClick={() => toggleChore.mutate({ id: chore.id, completed: !chore.completed })}
              className="w-full flex items-center justify-between bg-white hover:bg-stone-50/90 p-5 rounded-3xl border border-stone-200/80 shadow-xs text-left transition"
            >
              <div className="flex items-center gap-4">
                {chore.completed ? (
                  <CheckCircle2 className="w-8 h-8 text-[#81B29A] shrink-0" />
                ) : (
                  <Circle className="w-8 h-8 text-stone-300 shrink-0" />
                )}
                <span className={`text-2xl font-semibold ${chore.completed ? 'line-through text-stone-400' : 'text-stone-800'}`}>
                  {chore.title}
                </span>
              </div>
              <span className={`px-4 py-1.5 border rounded-full text-sm font-bold ${badgeStyle}`}>
                {chore.assignee}
              </span>
            </button>
          );
        })}
      </div>

      <TouchKeyboard
        visible={kbOpen}
        value={newTitle}
        onChange={setNewTitle}
        onSubmit={handleCreate}
        onClose={() => setKbOpen(false)}
      />
    </div>
  );
}
export function MealsView({ isLocked }: { isLocked: boolean }) {
  const { data: meals = [] } = useMeals();
  const updateMeal = useUpdateMeal();

  const [editingMeal, setEditingMeal] = useState<{ id: string; day: string } | null>(null);
  const [mealInput, setMealInput] = useState('');

  const handleSaveMeal = () => {
    if (!editingMeal || !mealInput.trim()) return;
    updateMeal.mutate({ id: editingMeal.id, meal_name: mealInput.trim() });
    setEditingMeal(null);
    setMealInput('');
  };

  const todayName = new Date().toLocaleDateString([], { weekday: 'long' });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {!isLocked && (
        <p className="text-stone-500 text-sm font-medium mb-4">
          Parent Mode active: tap any day card below to update the dinner plan.
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {meals.map((meal: any) => {
          const isToday = meal.day_of_week === todayName;
          return (
            <button
              key={meal.id}
              type="button"
              disabled={isLocked}
              onClick={() => {
                setEditingMeal({ id: meal.id, day: meal.day_of_week });
                setMealInput(meal.meal_name);
              }}
              className={`text-left p-6 rounded-3xl border transition shadow-xs flex flex-col justify-between min-h-[145px] ${
                isToday
                  ? 'bg-white border-[#E07A5F]/50 ring-2 ring-[#E07A5F]/15'
                  : 'bg-white border-stone-200/80'
              } ${!isLocked ? 'hover:border-[#E07A5F] cursor-pointer' : 'cursor-default'}`}
            >
              <div className="flex justify-between items-center w-full">
                <span className={`font-extrabold uppercase tracking-wider text-sm ${isToday ? 'text-[#E07A5F]' : 'text-stone-400'}`}>
                  {meal.day_of_week}
                </span>
                {!isLocked ? (
                  <span className="text-xs font-bold text-[#E07A5F] bg-[#E07A5F]/10 px-2.5 py-1 rounded-full">
                    Edit
                  </span>
                ) : (
                  <UtensilsCrossed className="w-4 h-4 text-stone-300" />
                )}
              </div>
              <div className="text-stone-800 text-2xl font-bold mt-3 leading-snug">{meal.meal_name}</div>
            </button>
          );
        })}
      </div>

      <TouchKeyboard
        visible={editingMeal !== null}
        value={mealInput}
        onChange={setMealInput}
        onSubmit={handleSaveMeal}
        onClose={() => setEditingMeal(null)}
      />
    </div>
  );
}

export function GroceryView() {
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [itemText, setItemText] = useState('');
  const [kbOpen, setKbOpen] = useState(false);
  const [showCrossedOff, setShowCrossedOff] = useState(false);

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['our-groceries', selectedListId],
    refetchInterval: 1000 * 15,
    queryFn: async () => {
      const url = selectedListId
        ? `/api/groceries?listId=${encodeURIComponent(selectedListId)}`
        : '/api/groceries';
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Error loading OurGroceries');
      return json;
    },
  });

  const lists = data?.lists || [];
  const activeList = data?.activeList;
  const rawItems = data?.items || [];

  const isChecked = (item: any) => Boolean(item.crossedOffAt || item.crossedOff === true);
  const activeItems = rawItems.filter((item: any) => !isChecked(item));
  const crossedOffItems = rawItems.filter((item: any) => isChecked(item));

  const handleAdd = async () => {
    if (!itemText.trim() || !activeList?.id) return;
    const value = itemText.trim();
    setItemText('');
    setKbOpen(false);
    await fetch('/api/groceries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listId: activeList.id, value }),
    });
    refetch();
  };

  const handleToggle = async (item: any) => {
    if (!activeList?.id) return;
    await fetch('/api/groceries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        listId: activeList.id,
        itemId: item.id,
        crossedOff: !isChecked(item),
      }),
    });
    refetch();
  };

  if (isPending) {
    return <div className="p-8 text-stone-500 text-xl font-medium">Syncing OurGroceries lists...</div>;
  }

  if (error) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-8 bg-white rounded-3xl border border-rose-200 text-center">
        <p className="text-rose-600 font-bold text-2xl">{(error as Error).message}</p>
      </div>
    );
  }

  return (
    <div className="w-full px-4 py-4">
      {/* Store List Switcher Pills */}
      {lists.length > 1 && (
        <div className="flex flex-wrap gap-2.5 mb-5">
          {lists.map((list: any) => {
            const isSelected = activeList?.id === list.id;
            return (
              <button
                key={list.id}
                onClick={() => setSelectedListId(list.id)}
                className={`px-5 py-2.5 rounded-full text-2xl font-bold transition ${
                  isSelected
                    ? 'bg-[#3D405B] text-white shadow-xs'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                {list.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Add Item Bar */}
      <div className="flex gap-3 mb-6 bg-white p-3 rounded-3xl border border-stone-200/80 shadow-xs">
        <input
          type="text"
          value={itemText}
          onFocus={() => setKbOpen(true)}
          onChange={(e) => setItemText(e.target.value)}
          placeholder={`Add to ${activeList?.name || 'Groceries'}...`}
          className="flex-1 bg-[#FAF8F5] border border-stone-200 rounded-2xl px-5 py-3.5 text-xl text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#3D405B]"
        />
        <button
          onClick={handleAdd}
          className="px-6 bg-[#3D405B] hover:bg-[#32354c] text-white rounded-2xl font-bold text-2xl flex items-center gap-2 shadow-xs transition"
        >
          <Plus className="w-5 h-5" /> Add
        </button>
      </div>

      {/* Active Items */}
      {activeItems.length === 0 ? (
        <p className="text-stone-400 text-2xl text-center py-6">No active items on {activeList?.name}.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeItems.map((item: any) => (
            <button
              key={item.id}
              onClick={() => handleToggle(item)}
              className="flex items-center gap-4 bg-white hover:bg-stone-50/90 p-4 rounded-2xl border border-stone-200/80 shadow-xs text-left transition"
            >
              <Circle className="w-7 h-7 text-stone-300 shrink-0" />
              <span className="text-2xl font-medium text-stone-800">{item.value}</span>
            </button>
          ))}
        </div>
      )}

      {/* Crossed-Off Items */}
      {crossedOffItems.length > 0 && (
  <div className="mt-8 border-t border-stone-200/80 pt-5">
    <button
      type="button"
      onClick={() => setShowCrossedOff(!showCrossedOff)}
      className="flex items-center justify-between w-full px-5 py-3.5 bg-white hover:bg-stone-50 rounded-2xl border border-stone-200/80 text-stone-600 font-bold text-2xl shadow-xs transition"
    >
      <span>Crossed Off History ({crossedOffItems.length})</span>
      <span className="text-sm text-[#3D405B]">
        {showCrossedOff ? 'Hide ▲' : 'Show ▼'}
      </span>
    </button>

    {showCrossedOff && (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-3 opacity-80">
        {crossedOffItems.map((item: any) => (
          <button
            key={item.id}
            onClick={() => handleToggle(item)}
            className="flex items-center gap-4 bg-white/70 p-4 rounded-2xl border border-stone-200/60 text-left transition"
          >
            <CheckCircle2 className="w-7 h-7 text-[#81B29A] shrink-0" />
            <span className="text-xl font-medium line-through text-stone-400">{item.value}</span>
          </button>
        ))}
      </div>
    )}
  </div>
)}


      <TouchKeyboard
        visible={kbOpen}
        value={itemText}
        onChange={setItemText}
        onSubmit={handleAdd}
        onClose={() => setKbOpen(false)}
      />
    </div>
  );
}
