'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import {
  useChores, useToggleChore, useAddChore,
  useMeals, useUpdateMeal, useGroceries, useAddGrocery, useToggleGrocery
} from '@/hooks/useDashboardData'
import { TouchKeyboard } from './TouchKeyboard';
import { CheckCircle2, Circle, Plus, Calendar as CalIcon, LogIn } from 'lucide-react';

export function CalendarView() {
  const supabase = createClient();

  const { data: events, isPending } = useQuery({
    queryKey: ['google-calendar'],
    staleTime: 0,
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.provider_token) return null;

      const timeMin = new Date().toISOString();
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(timeMin)}&maxResults=12&singleEvents=true&orderBy=startTime`,
        { headers: { Authorization: `Bearer ${session.provider_token}` } }
      );
      if (!res.ok) return [];
      const json = await res.json();
      return json.items || [];
    },
  });

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar.readonly',
        queryParams: { access_type: 'offline', prompt: 'consent' },
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  if (isPending) return <div className="p-8 text-slate-400 text-xl">Loading schedule...</div>;

  if (events === null) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8">
        <CalIcon className="w-16 h-16 text-blue-400" />
        <h2 className="text-2xl font-bold text-white">Connect Family Google Calendar</h2>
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
      {events.map((ev: any) => {
        const start = ev.start?.dateTime || ev.start?.date;
        const formatted = start ? new Date(start).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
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
    <div className="p-6 max-w-4xl mx-auto">
      {!isLocked && (
        <div className="flex gap-3 mb-6">
          <input
            type="text"
            value={newTitle}
            onFocus={() => setKbOpen(true)}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Tap to add a new chore..."
            className="flex-1 bg-slate-800 border border-slate-700 rounded-2xl px-5 py-4 text-xl text-white"
          />
          <select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-2xl px-4 py-4 text-xl text-white"
          >
            <option>Kids</option>
            <option>Parents</option>
            <option>Everyone</option>
          </select>
          <button
            onClick={handleCreate}
            className="px-6 bg-emerald-600 text-white rounded-2xl font-bold text-xl flex items-center gap-2"
          >
            <Plus className="w-6 h-6" /> Add
          </button>
        </div>
      )}

      <div className="space-y-3">
        {chores.map((chore: any) => (
          <button
            key={chore.id}
            onClick={() => toggleChore.mutate({ id: chore.id, completed: !chore.completed })}
            className="w-full flex items-center justify-between bg-slate-800/90 hover:bg-slate-800 p-5 rounded-2xl border border-slate-700 text-left"
          >
            <div className="flex items-center gap-4">
              {chore.completed ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
              ) : (
                <Circle className="w-8 h-8 text-slate-500 shrink-0" />
              )}
              <span className={`text-2xl font-medium ${chore.completed ? 'line-through text-slate-500' : 'text-white'}`}>
                {chore.title}
              </span>
            </div>
            <span className="px-3 py-1 bg-slate-700 text-slate-300 rounded-xl text-sm font-semibold">
              {chore.assignee}
            </span>
          </button>
        ))}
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

  return (
    <div className="p-6">
      {!isLocked && (
        <p className="text-slate-400 text-sm mb-4">Tap any day below to edit the dinner plan.</p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {meals.map((meal: any) => (
          <button
            key={meal.id}
            type="button"
            disabled={isLocked}
            onClick={() => {
              setEditingMeal({ id: meal.id, day: meal.day_of_week });
              setMealInput(meal.meal_name);
            }}
            className={`text-left bg-slate-800/90 border border-slate-700 p-6 rounded-2xl transition ${
              !isLocked ? 'hover:border-amber-500 active:bg-slate-800 cursor-pointer' : 'cursor-default'
            }`}
          >
            <div className="flex justify-between items-center">
              <span className="text-amber-400 font-bold uppercase tracking-wider text-sm">
                {meal.day_of_week}
              </span>
              {!isLocked && (
                <span className="text-xs text-slate-400 bg-slate-700/80 px-2 py-1 rounded-lg">
                  Tap to edit
                </span>
              )}
            </div>
            <div className="text-white text-2xl font-bold mt-2">{meal.meal_name}</div>
          </button>
        ))}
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
  const { data: items = [] } = useGroceries();
  const addGrocery = useAddGrocery();
  const toggleGrocery = useToggleGrocery();

  const [itemText, setItemText] = useState('');
  const [kbOpen, setKbOpen] = useState(false);

  const handleAdd = () => {
    if (!itemText.trim()) return;
    addGrocery.mutate(itemText.trim());
    setItemText('');
    setKbOpen(false);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex gap-3 mb-6">
        <input
          type="text"
          value={itemText}
          onFocus={() => setKbOpen(true)}
          onChange={(e) => setItemText(e.target.value)}
          placeholder="Tap to add grocery item..."
          className="flex-1 bg-slate-800 border border-slate-700 rounded-2xl px-5 py-4 text-xl text-white"
        />
        <button
          onClick={handleAdd}
          className="px-6 bg-blue-600 text-white rounded-2xl font-bold text-xl flex items-center gap-2"
        >
          <Plus className="w-6 h-6" /> Add
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((item: any) => (
          <button
            key={item.id}
            onClick={() => toggleGrocery.mutate({ id: item.id, checked: !item.checked })}
            className="flex items-center gap-4 bg-slate-800/90 p-4 rounded-2xl border border-slate-700 text-left"
          >
            {item.checked ? (
              <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
            ) : (
              <Circle className="w-7 h-7 text-slate-500 shrink-0" />
            )}
            <span className={`text-xl ${item.checked ? 'line-through text-slate-500' : 'text-white'}`}>
              {item.item_name}
            </span>
          </button>
        ))}
      </div>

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
