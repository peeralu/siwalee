import { NextResponse } from 'next/server';
import { clampCount, getDb, rowToGuest, type GuestRow } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guestId = Number(id);
  if (!Number.isInteger(guestId)) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 });
  }

  const db = getDb();
  const existing = db.prepare('SELECT * FROM guests WHERE id = ?').get(guestId) as
    | GuestRow
    | undefined;
  if (!existing) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const name =
    typeof body?.name === 'string' && body.name.trim() ? body.name.trim() : existing.name;
  const count = clampCount(body?.count ?? existing.count);
  const isComing = body?.isComing === undefined ? existing.is_coming : body.isComing ? 1 : 0;

  db.prepare(
    "UPDATE guests SET name = ?, count = ?, is_coming = ?, updated_at = datetime('now') WHERE id = ?",
  ).run(name, count, isComing, guestId);

  const row = db.prepare('SELECT * FROM guests WHERE id = ?').get(guestId) as GuestRow;
  return NextResponse.json(rowToGuest(row));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guestId = Number(id);
  if (!Number.isInteger(guestId)) {
    return NextResponse.json({ error: 'invalid id' }, { status: 400 });
  }
  const result = getDb().prepare('DELETE FROM guests WHERE id = ?').run(guestId);
  if (result.changes === 0) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
