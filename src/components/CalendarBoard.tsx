'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { Calendar as CalIcon, ChevronLeft, ChevronRight, LogIn } from 'lucide-react';

const CAL_COLORS = [
  'bg-rose-100 text-rose-900 border-l-[#E07A5F]',
  'bg-emerald-100 text-emerald-900 border-l-[#81B29A]',
  'bg-sky-100 text-sky-900 border-l-sky-600',
  'bg-amber-100 text-amber-900 border-l-amber-600',
  'bg-purple-100 text-purple-900 border-l-purple-600',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseEventDate(raw: string) {
  if (raw.length === 10) {
    const [y, m, d] = raw.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(raw);
}

export function CalendarBoard() {
  const supabase = createClient();
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());

  const rangeStart = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
  rangeStart.setDate(rangeStart.getDate() - rangeStart.getDay());
  const rangeEnd = new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 7);

  const { data: events, isPending } = useQuery({
    queryKey: ['google-calendar-all', cursorDate.getFullYear(), cursorDate.getMonth()],
    staleTime: 0,
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.provider_token) return null;

      const headers = { Authorization: `Bearer ${session.provider_token}` };
      const listUrl = ['https:/', 'www.' + 'googleapis.com', 'calendar', 'v3', 'users', 'me', 'calendarList'].join('/');
      const listRes = await fetch(listUrl, { headers });
      if (!listRes.ok) return [];

      const listJson = await listRes.json();
      const calendars = (listJson.items || []).filter((c: any) => c.selected !== false);

      const timeMin = encodeURIComponent(rangeStart.toISOString());
      const timeMax = encodeURIComponent(rangeEnd.toISOString());

      const allEvents: any[] = [];
      await Promise.all(
        calendars.map(async (cal: any, idx: number) => {
          const evUrl = [
  'https:/',
  'www.' + 'googleapis.com',
  'calendar',
  'v3',
  'calendars',
  encodeURIComponent(cal.id),
  'events',
].join('/');

          const res = await fetch(
            `${evUrl}?timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true&orderBy=startTime&maxResults=100`,
            { headers }
          );
          if (!res.ok) return;
          const json = await res.json();
          (json.items || []).forEach((ev: any) => {
            allEvents.push({
              ...ev,
              calendarName: cal.summaryOverride || cal.summary || 'Calendar',
              colorClass: CAL_COLORS[idx % CAL_COLORS.length],
            });
          });
        })
      );

      return allEvents.sort((a, b) => {
        const aTime = parseEventDate(a.start?.dateTime || a.start?.date).getTime();
        const bTime = parseEventDate(b.start?.dateTime || b.start?.date).getTime();
        return aTime - bTime;
      });
    },
  });

  const handleGoogleLogin = async () => {
    const scope = ['https:/', 'www.' + 'googleapis.com', 'auth', 'calendar.readonly'].join('/');
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: scope,
        queryParams: { access_type: 'offline', prompt: 'consent' },
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  };

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else {
      next.setDate(next.getDate() + dir * 7);
    }
    setCursorDate(next);
  };
  if (isPending) {
    return <div className="p-8 text-stone-500 text-xl font-medium">Loading shared family calendars...</div>;
  }

  if (events === null) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-12 bg-white rounded-3xl border border-stone-200/80 shadow-sm max-w-lg mx-auto mt-10">
        <div className="p-4 bg-[#FAF8F5] rounded-2xl">
          <CalIcon className="w-12 h-12 text-[#E07A5F]" />
        </div>
        <h2 className="text-2xl font-bold text-stone-800 text-center">Connect Family Calendars</h2>
        <p className="text-stone-500 text-center text-base">
          Sign in with Google to sync your primary and shared family calendars.
        </p>
        <button
          onClick={handleGoogleLogin}
          className="mt-2 px-7 py-4 bg-[#E07A5F] hover:bg-[#d16a4f] text-white rounded-2xl text-lg font-bold flex items-center gap-3 shadow-sm transition"
        >
          <LogIn className="w-5 h-5" /> Sign in with Google
        </button>
      </div>
    );
  }

  const eventsByDay: Record<string, any[]> = {};
  (events || []).forEach((ev: any) => {
    const raw = ev.start?.dateTime || ev.start?.date;
    if (!raw) return;
    const key = toDateKey(parseEventDate(raw));
    if (!eventsByDay[key]) eventsByDay[key] = [];
    eventsByDay[key].push(ev);
  });

  const daysToRender: Date[] = [];
  if (viewMode === 'month') {
    const firstOfMonth = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const startCell = new Date(firstOfMonth);
    startCell.setDate(1 - firstOfMonth.getDay());
    for (let i = 0; i < 35; i++) {
      const d = new Date(startCell);
      d.setDate(startCell.getDate() + i);
      daysToRender.push(d);
    }
  } else {
    const startOfWeek = new Date(cursorDate);
    startOfWeek.setDate(cursorDate.getDate() - cursorDate.getDay());
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      daysToRender.push(d);
    }
  }

  const todayKey = toDateKey(new Date());
  const headerLabel =
    viewMode === 'month'
      ? cursorDate.toLocaleDateString([], { month: 'long', year: 'numeric' })
      : `Week of ${daysToRender[0].toLocaleDateString([], { month: 'short', day: 'numeric' })}`;

  return (
    <div className="w-full px-4 py-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white px-5 py-3.5 rounded-3xl border border-stone-200/80 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => shiftPeriod(-1)}
            className="p-2.5 bg-[#FAF8F5] hover:bg-stone-100 rounded-xl border border-stone-200 text-stone-700"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => setCursorDate(new Date())}
            className="px-4 py-2 bg-[#FAF8F5] hover:bg-stone-100 rounded-xl border border-stone-200 text-sm font-bold text-stone-700"
          >
            Today
          </button>
          <button
            onClick={() => shiftPeriod(1)}
            className="p-2.5 bg-[#FAF8F5] hover:bg-stone-100 rounded-xl border border-stone-200 text-stone-700"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <h2 className="text-2xl font-extrabold text-stone-800 ml-3">{headerLabel}</h2>
        </div>

        <div className="flex bg-[#FAF8F5] p-1.5 rounded-2xl border border-stone-200">
          <button
            onClick={() => setViewMode('month')}
            className={`px-5 py-2 rounded-xl text-sm font-bold transition ${
              viewMode === 'month' ? 'bg-[#E07A5F] text-white shadow-xs' : 'text-stone-600'
            }`}
          >
            Month Grid
          </button>
          <button
            onClick={() => setViewMode('week')}
            className={`px-5 py-2 rounded-xl text-sm font-bold transition ${
              viewMode === 'week' ? 'bg-[#E07A5F] text-white shadow-xs' : 'text-stone-600'
            }`}
          >
            Week Grid
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-stone-300 shadow-xs overflow-hidden">
        <div className="grid grid-cols-7 border-b border-stone-300 bg-[#FAF8F5]">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-3 text-center text-xl font-extrabold uppercase tracking-wider text-stone-500">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {daysToRender.map((dateObj, idx) => {
            const key = toDateKey(dateObj);
            const isToday = key === todayKey;
            const isCurrentMonth = dateObj.getMonth() === cursorDate.getMonth();
            const dayEvents = eventsByDay[key] || [];

            return (
              <div
                key={key}
                className={`border-b border-r border-stone-400 p-2.5 flex flex-col gap-1.5 ${
                  viewMode === 'month' ? 'min-h-[125px]' : 'min-h-[440px]'
                } ${!isCurrentMonth && viewMode === 'month' ? 'bg-stone-50/70' : 'bg-white'} ${
                  (idx + 1) % 7 === 0 ? 'border-r-0' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-8 h-8 flex items-center justify-center rounded-full text-xl font-extrabold ${
                      isToday
                        ? 'bg-[#E07A5F] text-white'
                        : isCurrentMonth || viewMode === 'week'
                        ? 'text-stone-800'
                        : 'text-stone-400'
                    }`}
                  >
                    {dateObj.getDate()}
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  {dayEvents.map((ev: any) => {
                    const isAllDay = !ev.start?.dateTime;
                    const timeStr = isAllDay
                      ? ''
                      : new Date(ev.start.dateTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

                    return (
                      <div
                        key={`${ev.id}-${key}`}
                        className={`px-2.5 py-1.5 rounded-xl border-l-4 ${
                        viewMode === 'week' ? 'text-base' : 'text-md'
                        } font-bold leading-snug ${ev.colorClass}`}
                        title={`${ev.calendarName}: ${ev.summary}`}
                      >
                        {timeStr && <span className="opacity-75 mr-1">{timeStr}</span>}
                        <span>{ev.summary || 'Untitled'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
