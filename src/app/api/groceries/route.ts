import { NextResponse } from 'next/server';
import { OurGroceries } from 'ourgroceries';

async function getClient() {
  const username = process.env.OG_EMAIL;
  const password = process.env.OG_PASSWORD;
  if (!username || !password) {
    throw new Error('Missing OG_EMAIL or OG_PASSWORD in .env.local');
  }

  const client: any = new (OurGroceries as any)({ username, password });
  if (typeof client.login === 'function') {
    await client.login();
  } else if (typeof client.authenticate === 'function') {
    await client.authenticate(username, password);
  }
  return client;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedListId = searchParams.get('listId');

    const client = await getClient();
    const overview = await client.getMyLists();
    const lists = overview?.shoppingLists || [];

    if (lists.length === 0) {
      return NextResponse.json({ lists: [], activeList: null, items: [] });
    }

    const activeList = lists.find((l: any) => l.id === requestedListId) || lists[0];
    const details = typeof client.getListItems === 'function'
      ? await client.getListItems(activeList.id)
      : await client.getList(activeList.id);
    const items = details?.list?.items || details?.items || [];

    return NextResponse.json({ lists, activeList, items });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load OurGroceries' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { listId, value } = await request.json();
    const client = await getClient();
    await client.addItemToList(listId, value);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to add item' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { listId, itemId, crossedOff } = await request.json();
    const client = await getClient();
    await client.toggleItemCrossedOff(listId, itemId, crossedOff);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to toggle item' }, { status: 500 });
  }
}
