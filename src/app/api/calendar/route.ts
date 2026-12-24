import { NextResponse } from 'next/server';
import { GoogleCalendarAuthError, getGoogleAccessToken } from '@/lib/google-calendar/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

type GoogleCalendar = {
  id: string;
  summary?: string;
  summaryOverride?: string;
  selected?: boolean;
  accessRole?: string;
};

type GoogleEvent = {
  id: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  description?: string;
  location?: string;
  calendarId?: string;
  [key: string]: unknown;
};

type EventDate = { date?: string; dateTime?: string };

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function getUser() {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

async function googleJson<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });
  const body = await response.json();
  if (!response.ok) {
    const message =
      typeof body?.error?.message === 'string'
        ? body.error.message
        : `Google Calendar request failed (${response.status}).`;
    throw new Error(message);
  }
  return body as T;
}

function isValidEventDate(value: EventDate | undefined): value is EventDate {
  if (!value) return false;
  const { date, dateTime } = value;
  if (typeof date === 'string' && typeof dateTime === 'string') return false;
  if (typeof date === 'string') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsedDate = new Date(`${date}T00:00:00Z`);
    return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().startsWith(date);
  }
  if (typeof dateTime === 'string') return !Number.isNaN(Date.parse(dateTime));
  return false;
}

function eventEndIsAfterStart(start: EventDate, end: EventDate) {
  if (start.date && end.date) return end.date > start.date;
  const startTime = start.dateTime ? Date.parse(start.dateTime) : Date.parse(`${start.date}T00:00:00`);
  const endTime = end.dateTime ? Date.parse(end.dateTime) : Date.parse(`${end.date}T00:00:00`);
  return endTime > startTime;
}

async function listCalendars(accessToken: string) {
  const result = await googleJson<{ items?: GoogleCalendar[] }>(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=250',
    accessToken
  );
  return result.items || [];
}

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return jsonError('Sign in with Google to access your calendar.', 401);

  const { searchParams } = new URL(request.url);
  const timeMin = searchParams.get('timeMin');
  const timeMax = searchParams.get('timeMax');
  if (
    !timeMin ||
    !timeMax ||
    Number.isNaN(Date.parse(timeMin)) ||
    Number.isNaN(Date.parse(timeMax)) ||
    Date.parse(timeMax) <= Date.parse(timeMin)
  ) {
    return jsonError('A valid calendar date range is required.', 400);
  }

  try {
    const accessToken = await getGoogleAccessToken(user.id);
    const calendars = await listCalendars(accessToken);
    const visibleCalendars = calendars.filter((calendar) => calendar.selected !== false);
    const eventsByCalendar = await Promise.all(
      visibleCalendars.map(async (calendar) => {
        const url = new URL(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events`
        );
        url.searchParams.set('timeMin', timeMin);
        url.searchParams.set('timeMax', timeMax);
        url.searchParams.set('singleEvents', 'true');
        url.searchParams.set('orderBy', 'startTime');
        url.searchParams.set('maxResults', '100');
        const result = await googleJson<{ items?: GoogleEvent[] }>(url.toString(), accessToken);
        return (result.items || []).map((event) => ({ ...event, calendarId: calendar.id }));
      })
    );

    return NextResponse.json(
      { calendars, events: eventsByCalendar.flat() },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof GoogleCalendarAuthError) return jsonError(error.message, 401);
    return jsonError(error instanceof Error ? error.message : 'Could not load Google Calendar.', 502);
  }
}

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  if (request.headers.get('origin') !== requestUrl.origin) {
    return jsonError('Invalid request origin.', 403);
  }

  const user = await getUser();
  if (!user) return jsonError('Sign in with Google to create calendar events.', 401);

  let payload: {
    calendarId?: unknown;
    summary?: unknown;
    description?: unknown;
    start?: EventDate;
    end?: EventDate;
  };
  try {
    payload = await request.json();
  } catch {
    return jsonError('Request body must be valid JSON.', 400);
  }

  if (
    typeof payload.calendarId !== 'string' ||
    !payload.calendarId ||
    typeof payload.summary !== 'string' ||
    !payload.summary.trim() ||
    (payload.description !== undefined && typeof payload.description !== 'string') ||
    !isValidEventDate(payload.start) ||
    !isValidEventDate(payload.end) ||
    Boolean(payload.start.date) !== Boolean(payload.end.date) ||
    !eventEndIsAfterStart(payload.start, payload.end)
  ) {
    return jsonError('Event title, calendar, and valid start/end dates are required.', 400);
  }

  try {
    const accessToken = await getGoogleAccessToken(user.id);
    const calendars = await listCalendars(accessToken);
    const calendar = calendars.find((item) => item.id === payload.calendarId);
    if (!calendar || (calendar.accessRole !== 'owner' && calendar.accessRole !== 'writer')) {
      return jsonError('You do not have permission to create events on this calendar.', 403);
    }

    const event = await googleJson<GoogleEvent>(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(payload.calendarId)}/events`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: payload.summary.trim(),
          description: typeof payload.description === 'string' ? payload.description.trim() || undefined : undefined,
          start: payload.start,
          end: payload.end,
        }),
      }
    );
    return NextResponse.json({ event }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof GoogleCalendarAuthError) return jsonError(error.message, 401);
    return jsonError(error instanceof Error ? error.message : 'Could not create the Google Calendar event.', 502);
  }
}
