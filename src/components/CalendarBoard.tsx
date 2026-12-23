'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { Calendar as CalIcon, ChevronLeft, ChevronRight, LogIn, Plus, X } from 'lucide-react';

const CAL_COLORS = [
  'bg-rose-100 text-rose-900 border-l-[#E07A5F]',
  'bg-emerald-100 text-emerald-900 border-l-[#81B29A]',
  'bg-sky-100 text-sky-900 border-l-sky-600',
  'bg-amber-100 text-amber-900 border-l-amber-600',
  'bg-purple-100 text-purple-900 border-l-purple-600',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type GoogleCalendar = {
  id: string;
  summary?: string;
  summaryOverride?: string;
  selected?: boolean;
  accessRole?: string;
};

type CalendarEvent = {
  id: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  description?: string;
  location?: string;
  calendarName: string;
  colorClass: string;
};

type CalendarData = {
  events: CalendarEvent[];
  writableCalendars: GoogleCalendar[];
};

type EventForm = {
  summary: string;
  eventDate: string;
  start: string;
  end: string;
  allDay: boolean;
  description: string;
  calendarId: string;
};

function toDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toDateTimeLocal(d: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${toDateKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseEventDate(raw: string) {
  if (raw.length === 10) {
    const [y, m, d] = raw.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(raw);
}

function formatEventDateTime(event: CalendarEvent) {
  const start = event.start?.dateTime || event.start?.date;
  if (!start) return 'Date not available';

  if (event.start?.dateTime) {
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    };
    const startLabel = new Date(event.start.dateTime).toLocaleString([], options);
    const endLabel = event.end?.dateTime
      ? new Date(event.end.dateTime).toLocaleString([], options)
      : '';
    return endLabel ? `${startLabel} – ${endLabel}` : startLabel;
  }

  const startDate = parseEventDate(start);
  const end = event.end?.date;
  if (!end) return startDate.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });

  const endDate = parseEventDate(end);
  endDate.setDate(endDate.getDate() - 1);
  const options: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' };
  const startLabel = startDate.toLocaleDateString([], options);
  const endLabel = endDate.toLocaleDateString([], options);
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

export function CalendarBoard() {
  const supabase = createClient();
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [showCreateEvent, setShowCreateEvent] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [oauthError, setOauthError] = useState('');
  const [form, setForm] = useState<EventForm>(() => {
    const start = new Date();
    start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0);
    const end = new Date(start);
    end.setHours(end.getHours() + 1);
    return {
      summary: '',
      eventDate: toDateKey(start),
      start: toDateTimeLocal(start),
      end: toDateTimeLocal(end),
      allDay: false,
      description: '',
      calendarId: '',
    };
  });

  const rangeStart = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
  rangeStart.setDate(rangeStart.getDate() - rangeStart.getDay());
  const rangeEnd = new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 7);

  const { data: calendarData, isPending, error: calendarError } = useQuery<CalendarData | null, Error>({
    queryKey: ['google-calendar-all', cursorDate.getFullYear(), cursorDate.getMonth()],
    staleTime: 0,
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.provider_token) return null;

      const headers = { Authorization: `Bearer ${session.provider_token}` };
      const listUrl = 'https://www.googleapis.com/calendar/v3/users/me/calendarList';
      const listRes = await fetch(listUrl, { headers });
      if (!listRes.ok) {
        throw new Error(`Could not load Google calendars (${listRes.status} ${listRes.statusText}).`);
      }

      const listJson = (await listRes.json()) as { items?: GoogleCalendar[] };
      const calendars = listJson.items || [];
      const visibleCalendars = calendars.filter((calendar) => calendar.selected !== false);

      const timeMin = encodeURIComponent(rangeStart.toISOString());
      const timeMax = encodeURIComponent(rangeEnd.toISOString());

      const allEvents: CalendarEvent[] = [];
      await Promise.all(
        visibleCalendars.map(async (calendar, idx) => {
          const evUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events`;
          const res = await fetch(
            `${evUrl}?timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true&orderBy=startTime&maxResults=100`,
            { headers }
          );
          if (!res.ok) {
            throw new Error(`Could not load events from ${calendar.summary || 'a calendar'} (${res.status} ${res.statusText}).`);
          }
          const json = (await res.json()) as {
            items?: Omit<CalendarEvent, 'calendarName' | 'colorClass'>[];
          };
          (json.items || []).forEach((ev) => {
            allEvents.push({
              ...ev,
              calendarName: calendar.summaryOverride || calendar.summary || 'Calendar',
              colorClass: CAL_COLORS[idx % CAL_COLORS.length],
            });
          });
        })
      );

      allEvents.sort((a, b) => {
        const aStart = a.start?.dateTime || a.start?.date;
        const bStart = b.start?.dateTime || b.start?.date;
        const aTime = aStart ? parseEventDate(aStart).getTime() : 0;
        const bTime = bStart ? parseEventDate(bStart).getTime() : 0;
        return aTime - bTime;
      });
      return {
        events: allEvents,
        writableCalendars: calendars.filter(
          (calendar) => calendar.accessRole === 'owner' || calendar.accessRole === 'writer'
        ),
      };
    },
  });

  const handleGoogleLogin = async () => {
    setOauthError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events',
        queryParams: { access_type: 'offline', prompt: 'consent' },
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) setOauthError(error.message);
  };

  const writableCalendars = calendarData?.writableCalendars || [];

  const createEvent = useMutation({
    mutationFn: async (eventForm: EventForm) => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.provider_token) {
        throw new Error('Your Google session has expired. Reconnect Google and try again.');
      }
      if (!eventForm.summary.trim()) throw new Error('Enter an event title.');
      if (!eventForm.calendarId) throw new Error('Choose a calendar you can edit.');

      let start: { date?: string; dateTime?: string };
      let end: { date?: string; dateTime?: string };
      if (eventForm.allDay) {
        if (!eventForm.eventDate) throw new Error('Choose a date for the event.');
        const dayAfter = new Date(`${eventForm.eventDate}T00:00:00`);
        if (Number.isNaN(dayAfter.getTime())) throw new Error('Choose a valid event date.');
        dayAfter.setDate(dayAfter.getDate() + 1);
        start = { date: eventForm.eventDate };
        end = { date: toDateKey(dayAfter) };
      } else {
        const startDateTime = new Date(eventForm.start);
        const endDateTime = new Date(eventForm.end);
        if (Number.isNaN(startDateTime.getTime()) || Number.isNaN(endDateTime.getTime())) {
          throw new Error('Choose valid start and end times.');
        }
        if (endDateTime <= startDateTime) throw new Error('The end time must be after the start time.');
        start = { dateTime: startDateTime.toISOString() };
        end = { dateTime: endDateTime.toISOString() };
      }

      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(eventForm.calendarId)}/events`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.provider_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            summary: eventForm.summary.trim(),
            description: eventForm.description.trim() || undefined,
            start,
            end,
          }),
        }
      );
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new Error(
            `Google denied event creation (${response.status}). Reconnect Google and grant calendar edit access, then try again.`
          );
        }
        throw new Error(`Could not create the event (${response.status} ${response.statusText}).`);
      }
    },
    onSuccess: async (_data, eventForm) => {
      await queryClient.invalidateQueries({ queryKey: ['google-calendar-all'] });
      const eventDate = eventForm.allDay ? eventForm.eventDate : eventForm.start.slice(0, 10);
      setCursorDate(new Date(`${eventDate}T00:00:00`));
      setShowCreateEvent(false);
      setForm((current) => ({ ...current, summary: '', description: '' }));
    },
  });

  const openCreateEvent = (date?: Date) => {
    createEvent.reset();
    setForm((current) => {
      const eventDate = date ? toDateKey(date) : current.eventDate;
      return {
        ...current,
        eventDate,
        start: date ? `${eventDate}${current.start.slice(10)}` : current.start,
        end: date ? `${eventDate}${current.end.slice(10)}` : current.end,
        calendarId: writableCalendars.some((calendar) => calendar.id === current.calendarId)
          ? current.calendarId
          : writableCalendars[0]?.id || '',
      };
    });
    setShowCreateEvent(true);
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

  if (calendarError) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-12 bg-white rounded-3xl border border-rose-200 shadow-sm max-w-lg mx-auto mt-10">
        <p className="text-rose-700 text-center font-semibold">{calendarError.message}</p>
        <button
          type="button"
          onClick={handleGoogleLogin}
          className="px-6 py-3 bg-[#E07A5F] hover:bg-[#d16a4f] text-white rounded-2xl font-bold flex items-center gap-2"
        >
          <LogIn className="w-5 h-5" /> Reconnect Google
        </button>
        {oauthError && <p className="text-rose-700 text-center">{oauthError}</p>}
      </div>
    );
  }

  if (calendarData === null) {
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
        {oauthError && <p className="text-rose-700 text-center">{oauthError}</p>}
      </div>
    );
  }

  const events = calendarData?.events || [];
  const eventsByDay: Record<string, CalendarEvent[]> = {};
  events.forEach((ev) => {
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="px-4 py-2.5 bg-[#FAF8F5] hover:bg-stone-100 rounded-xl border border-stone-200 text-sm font-bold text-stone-700 flex items-center gap-2"
          >
            <LogIn className="w-4 h-4" /> Reconnect Google
          </button>
          <button
            type="button"
            disabled={writableCalendars.length === 0}
            onClick={() => openCreateEvent()}
            title={writableCalendars.length === 0 ? 'No calendars are available for editing' : undefined}
            className="px-4 py-2.5 bg-[#E07A5F] hover:bg-[#d16a4f] disabled:bg-stone-300 disabled:cursor-not-allowed text-white rounded-xl text-sm font-bold flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> New event
          </button>
          <div className="flex bg-[#FAF8F5] p-1.5 rounded-2xl border border-stone-200">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-5 py-2 rounded-xl text-sm font-bold transition ${
                viewMode === 'month' ? 'bg-[#E07A5F] text-white shadow-xs' : 'text-stone-600'
              }`}
            >
              Month Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-5 py-2 rounded-xl text-sm font-bold transition ${
                viewMode === 'week' ? 'bg-[#E07A5F] text-white shadow-xs' : 'text-stone-600'
              }`}
            >
              Week Grid
            </button>
          </div>
        </div>
      </div>
      {oauthError && <p role="alert" className="text-rose-700 font-medium">{oauthError}</p>}
      {writableCalendars.length === 0 && (
        <p className="text-sm text-stone-500">
          No writable Google calendars were found. Reconnect Google or ask the calendar owner for edit access.
        </p>
      )}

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
                  <button
                    type="button"
                    disabled={writableCalendars.length === 0}
                    onClick={() => openCreateEvent(dateObj)}
                    aria-label={`Create event on ${dateObj.toLocaleDateString([], {
                      weekday: 'long',
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}`}
                    title={writableCalendars.length === 0 ? 'No calendars are available for editing' : 'Create event'}
                    className="p-1.5 rounded-lg text-stone-500 hover:bg-[#E07A5F]/10 hover:text-[#E07A5F] disabled:text-stone-300 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex flex-col gap-1">
                  {dayEvents.map((ev) => {
                    const startDateTime = ev.start?.dateTime;
                    const timeStr = !startDateTime
                      ? ''
                      : new Date(startDateTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

                    return (
                      <button
                        type="button"
                        key={`${ev.id}-${key}`}
                        onClick={() => setSelectedEvent(ev)}
                        className={`px-2.5 py-1.5 rounded-xl border-l-4 ${
                          viewMode === 'week' ? 'text-base' : 'text-md'
                        } w-full text-left font-bold leading-snug ${ev.colorClass} hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-[#E07A5F]`}
                        title={`${ev.calendarName}: ${ev.summary}`}
                      >
                        {timeStr && <span className="opacity-75 mr-1">{timeStr}</span>}
                        <span>{ev.summary || 'Untitled'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-details-title"
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-stone-200 shadow-xl p-6"
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h2 id="event-details-title" className="text-2xl font-extrabold text-stone-800">
                  {selectedEvent.summary || 'Untitled event'}
                </h2>
                <p className="mt-1 text-stone-500">{selectedEvent.calendarName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close event details"
                className="p-2 rounded-xl text-stone-500 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="space-y-4 text-stone-700">
              <div>
                <dt className="text-sm font-bold text-stone-500">When</dt>
                <dd className="mt-1">{formatEventDateTime(selectedEvent)}</dd>
              </div>
              {selectedEvent.location && (
                <div>
                  <dt className="text-sm font-bold text-stone-500">Location</dt>
                  <dd className="mt-1 whitespace-pre-wrap">{selectedEvent.location}</dd>
                </div>
              )}
              {selectedEvent.description && (
                <div>
                  <dt className="text-sm font-bold text-stone-500">Description</dt>
                  <dd className="mt-1 whitespace-pre-wrap">{selectedEvent.description}</dd>
                </div>
              )}
            </dl>

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="px-5 py-3 rounded-xl bg-[#E07A5F] hover:bg-[#d16a4f] text-white font-bold"
              >
                Done
              </button>
            </div>
          </section>
        </div>
      )}

      {showCreateEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-event-title"
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-stone-200 shadow-xl p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 id="create-event-title" className="text-2xl font-extrabold text-stone-800">Create calendar event</h2>
              <button
                type="button"
                onClick={() => setShowCreateEvent(false)}
                aria-label="Close event form"
                className="p-2 rounded-xl text-stone-500 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                createEvent.mutate(form);
              }}
              className="flex flex-col gap-4"
            >
              <label className="flex flex-col gap-1.5 text-sm font-bold text-stone-700">
                Title
                <input
                  required
                  autoFocus
                  value={form.summary}
                  onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))}
                  className="rounded-xl border border-stone-300 px-4 py-3 text-base font-normal focus:outline-none focus:border-[#E07A5F]"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-sm font-bold text-stone-700">
                Calendar
                <select
                  required
                  value={form.calendarId}
                  onChange={(event) => setForm((current) => ({ ...current, calendarId: event.target.value }))}
                  className="rounded-xl border border-stone-300 px-4 py-3 text-base font-normal focus:outline-none focus:border-[#E07A5F]"
                >
                  {writableCalendars.map((calendar) => (
                    <option key={calendar.id} value={calendar.id}>
                      {calendar.summaryOverride || calendar.summary || 'Calendar'}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-3 text-sm font-bold text-stone-700">
                <input
                  type="checkbox"
                  checked={form.allDay}
                  onChange={(event) => setForm((current) => ({ ...current, allDay: event.target.checked }))}
                  className="h-5 w-5 accent-[#E07A5F]"
                />
                All-day event
              </label>

              {form.allDay ? (
                <label className="flex flex-col gap-1.5 text-sm font-bold text-stone-700">
                  Date
                  <input
                    required
                    type="date"
                    value={form.eventDate}
                    onChange={(event) => {
                      const eventDate = event.target.value;
                      setForm((current) => ({
                        ...current,
                        eventDate,
                        start: `${eventDate}${current.start.slice(10)}`,
                        end: `${eventDate}${current.end.slice(10)}`,
                      }));
                    }}
                    className="rounded-xl border border-stone-300 px-4 py-3 text-base font-normal focus:outline-none focus:border-[#E07A5F]"
                  />
                </label>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5 text-sm font-bold text-stone-700">
                    Starts
                    <input
                      required
                      type="datetime-local"
                      value={form.start}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          start: event.target.value,
                          eventDate: event.target.value.slice(0, 10),
                        }))
                      }
                      className="min-w-0 rounded-xl border border-stone-300 px-3 py-3 text-base font-normal focus:outline-none focus:border-[#E07A5F]"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-bold text-stone-700">
                    Ends
                    <input
                      required
                      type="datetime-local"
                      value={form.end}
                      onChange={(event) => setForm((current) => ({ ...current, end: event.target.value }))}
                      className="min-w-0 rounded-xl border border-stone-300 px-3 py-3 text-base font-normal focus:outline-none focus:border-[#E07A5F]"
                    />
                  </label>
                </div>
              )}

              <label className="flex flex-col gap-1.5 text-sm font-bold text-stone-700">
                Description (optional)
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                  className="resize-y rounded-xl border border-stone-300 px-4 py-3 text-base font-normal focus:outline-none focus:border-[#E07A5F]"
                />
              </label>

              {createEvent.error && (
                <p role="alert" className="text-rose-700 font-medium">{createEvent.error.message}</p>
              )}
              <p className="text-sm text-stone-500">
                If Google denies the write, use “Reconnect Google” to grant calendar edit access.
              </p>
              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="px-4 py-3 rounded-xl border border-stone-300 text-stone-700 font-bold hover:bg-stone-50"
                >
                  Reconnect Google
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateEvent(false)}
                  className="px-4 py-3 rounded-xl border border-stone-300 text-stone-700 font-bold hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createEvent.isPending}
                  className="px-5 py-3 rounded-xl bg-[#E07A5F] hover:bg-[#d16a4f] disabled:bg-stone-300 text-white font-bold"
                >
                  {createEvent.isPending ? 'Creating...' : 'Create event'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
