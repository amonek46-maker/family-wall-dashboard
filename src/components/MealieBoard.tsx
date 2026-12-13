'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, CheckSquare, Clock, Send, Square, UtensilsCrossed, X } from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function MealieBoard() {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [selectedTitle, setSelectedTitle] = useState<string>('');
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [targetListId, setTargetListId] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [sentBanner, setSentBanner] = useState<string | null>(null);

  const { data: planData, isPending, error } = useQuery({
    queryKey: ['mealie-week-plan'],
    staleTime: 1000 * 60 * 2,
    queryFn: async () => {
      const res = await fetch('/api/meals');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load Mealie plan');
      return json;
    },
  });

  const { data: ogData } = useQuery({
    queryKey: ['our-groceries-lists-only'],
    queryFn: async () => {
      const res = await fetch('/api/groceries');
      if (!res.ok) return { lists: [] };
      return res.json();
    },
  });

  const { data: recipeData, isFetching: loadingRecipe } = useQuery({
    queryKey: ['mealie-recipe', selectedSlug],
    enabled: Boolean(selectedSlug),
    queryFn: async () => {
      const res = await fetch(`/api/meals?slug=${encodeURIComponent(selectedSlug!)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load recipe');

      const initialChecks: Record<number, boolean> = {};
      (json.recipe?.recipeIngredient || []).forEach((_: any, i: number) => {
        initialChecks[i] = true;
      });
      setCheckedItems(initialChecks);
      return json.recipe;
    },
  });

  const entries = planData?.entries || [];
  const groceryLists = ogData?.lists || [];
  const activeStoreId = targetListId || groceryLists[0]?.id || '';

  const mealsByDay: Record<string, any[]> = {};
  DAYS.forEach((d) => (mealsByDay[d] = []));

  entries.forEach((entry: any) => {
    if (!entry.date) return;
    const [y, m, d] = entry.date.split('-').map(Number);
    const dayName = new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'long' });
    if (mealsByDay[dayName]) {
      mealsByDay[dayName].push(entry);
    }
  });

  const handleSendToOurGroceries = async () => {
    if (!recipeData || !activeStoreId) return;
    const ingredients = recipeData.recipeIngredient || [];
    const toSend = ingredients
      .filter((_: any, idx: number) => checkedItems[idx])
      .map((ing: any) => ing.display || ing.note || ing.food?.name || '')
      .filter(Boolean);

    if (toSend.length === 0) return;

    setSending(true);
    try {
      await Promise.all(
        toSend.map((value: string) =>
          fetch('/api/groceries', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ listId: activeStoreId, value }),
          })
        )
      );
      const listName = groceryLists.find((l: any) => l.id === activeStoreId)?.name || 'OurGroceries';
      setSentBanner(`Added ${toSend.length} ingredients to ${listName}!`);
      setTimeout(() => setSentBanner(null), 3500);
    } finally {
      setSending(false);
    }
  };
  if (isPending) {
    return <div className="p-8 text-stone-500 text-xl font-medium">Loading Mealie dinner plan...</div>;
  }

  if (error) {
    return (
      <div className="p-8 max-w-xl mx-auto mt-8 bg-white rounded-3xl border border-rose-200 text-center">
        <p className="text-rose-600 font-bold text-lg">{(error as Error).message}</p>
        <p className="text-stone-500 text-sm mt-2">
          Confirm Mealie is running and MEALIE_URL / MEALIE_API_TOKEN are set in .env.local.
        </p>
      </div>
    );
  }

  const todayName = new Date().toLocaleDateString([], { weekday: 'long' });

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {DAYS.map((dayName) => {
          const isToday = dayName === todayName;
          const dayMeals = mealsByDay[dayName] || [];

          return (
            <div
              key={dayName}
              className={`p-5 rounded-3xl border shadow-xs flex flex-col justify-between min-h-[175px] ${
                isToday
                  ? 'bg-white border-[#E07A5F]/50 ring-2 ring-[#E07A5F]/15'
                  : 'bg-white border-stone-200/80'
              }`}
            >
              <div className="flex justify-between items-center pb-2 border-b border-stone-100">
                <span className={`font-extrabold uppercase tracking-wider text-sm ${isToday ? 'text-[#E07A5F]' : 'text-stone-400'}`}>
                  {dayName}
                </span>
                <UtensilsCrossed className="w-4 h-4 text-stone-300" />
              </div>

              <div className="flex-1 flex flex-col justify-center gap-2.5 mt-3">
                {dayMeals.length === 0 ? (
                  <span className="text-stone-400 text-base italic">Nothing planned</span>
                ) : (
                  dayMeals.map((entry: any) => {
                    const recipe = entry.recipe;
                    const label = recipe?.name || entry.title || 'Planned Meal';
                    const hasRecipe = Boolean(recipe?.slug);

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        disabled={!hasRecipe}
                        onClick={() => {
                          if (hasRecipe) {
                            setSelectedSlug(recipe.slug);
                            setSelectedTitle(label);
                          }
                        }}
                        className={`text-left p-3 rounded-2xl transition ${
                          hasRecipe
                            ? 'bg-[#FAF8F5] hover:bg-amber-50 border border-stone-200/70 cursor-pointer'
                            : 'bg-transparent'
                        }`}
                      >
                        <div className="text-stone-800 text-xl font-bold leading-snug">{label}</div>
                        {hasRecipe && (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#E07A5F] mt-1.5">
                            <BookOpen className="w-3.5 h-3.5" /> Tap for Recipe & Ingredients
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selectedSlug && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-7 py-5 border-b border-stone-200 bg-[#FAF8F5]">
              <div>
                <h3 className="text-2xl font-extrabold text-stone-800">{recipeData?.name || selectedTitle}</h3>
                {recipeData?.totalTime && (
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-stone-500 mt-1">
                    <Clock className="w-4 h-4" /> Total Time: {recipeData.totalTime}
                  </div>
                )}
              </div>
              <button
                onClick={() => setSelectedSlug(null)}
                className="p-2.5 bg-white hover:bg-stone-100 rounded-2xl border border-stone-200 text-stone-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-7 grid grid-cols-1 md:grid-cols-2 gap-8">
              {loadingRecipe ? (
                <div className="col-span-2 text-center py-12 text-stone-500 text-lg">Loading recipe details...</div>
              ) : (
                <>
                  <div>
                    <h4 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-3">
                      Ingredients (Uncheck items you already have)
                    </h4>
                    <div className="space-y-2">
                      {(recipeData?.recipeIngredient || []).map((ing: any, idx: number) => {
                        const isChecked = Boolean(checkedItems[idx]);
                        const text = ing.display || ing.note || ing.food?.name || 'Ingredient';
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                            className="w-full flex items-start gap-3 p-3 rounded-2xl bg-[#FAF8F5] hover:bg-stone-100 text-left transition"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-6 h-6 text-[#81B29A] shrink-0 mt-0.5" />
                            ) : (
                              <Square className="w-6 h-6 text-stone-300 shrink-0 mt-0.5" />
                            )}
                            <span className={`text-base font-medium ${isChecked ? 'text-stone-800' : 'text-stone-400 line-through'}`}>
                              {text}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-extrabold uppercase tracking-wider text-stone-400 mb-3">
                      Instructions
                    </h4>
                    <ol className="space-y-4">
                      {(recipeData?.recipeInstructions || []).map((step: any, idx: number) => (
                        <li key={idx} className="flex gap-3 text-stone-700 text-base leading-relaxed">
                          <span className="w-7 h-7 rounded-full bg-[#E07A5F]/15 text-[#E07A5F] font-extrabold text-sm flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{step.text}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </>
              )}
            </div>

            <div className="px-7 py-4 border-t border-stone-200 bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-3">
              {sentBanner ? (
                <div className="text-emerald-700 font-bold text-base bg-emerald-100 px-4 py-2 rounded-xl">
                  ✓ {sentBanner}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-stone-600">Send to list:</span>
                  <select
                    value={activeStoreId}
                    onChange={(e) => setTargetListId(e.target.value)}
                    className="bg-white border border-stone-200 rounded-xl px-3.5 py-2 text-base font-bold text-stone-800"
                  >
                    {groceryLists.map((list: any) => (
                      <option key={list.id} value={list.id}>
                        {list.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                disabled={sending || !activeStoreId}
                onClick={handleSendToOurGroceries}
                className="px-6 py-3 bg-[#3D405B] hover:bg-[#2f3247] disabled:opacity-50 text-white rounded-2xl font-bold text-base flex items-center gap-2 shadow-xs transition"
              >
                <Send className="w-4 h-4" />
                {sending ? 'Sending...' : 'Send Checked to OurGroceries'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
