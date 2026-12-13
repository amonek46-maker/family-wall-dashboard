import { NextResponse } from 'next/server';

function getMealieConfig() {
  const baseUrl = (process.env.MEALIE_URL || '').replace(/\/$/, '');
  const token = process.env.MEALIE_API_TOKEN;
  if (!baseUrl || !token) {
    throw new Error('Missing MEALIE_URL or MEALIE_API_TOKEN in .env.local');
  }
  return {
    baseUrl,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const { baseUrl, headers } = getMealieConfig();

    if (slug) {
      const res = await fetch(`${baseUrl}/api/recipes/${encodeURIComponent(slug)}`, {
        headers,
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Recipe fetch failed (${res.status})`);
      const recipe = await res.json();
      return NextResponse.json({ recipe });
    }

    const now = new Date();
    const day = now.getDay();
    const diffToMon = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.getFullYear(), now.getMonth(), diffToMon);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const planUrl = `${baseUrl}/api/households/mealplans?start_date=${fmt(monday)}&end_date=${fmt(sunday)}&perPage=50`;
    const res = await fetch(planUrl, { headers, cache: 'no-store' });
    if (!res.ok) throw new Error(`Meal plan fetch failed (${res.status})`);
    const json = await res.json();

    return NextResponse.json({
      weekStart: fmt(monday),
      entries: json.items || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Mealie API error' }, { status: 500 });
  }
}
