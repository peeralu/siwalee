import { NextResponse } from 'next/server';
import { clampCount, getDb, rowToGuest, type GuestRow } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const rows = getDb().prepare('SELECT * FROM guests ORDER BY id').all() as GuestRow[];
  return NextResponse.json(rows.map(rowToGuest));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  const count = clampCount(body?.count ?? 1);
  const isComing = body?.isComing ? 1 : 0;

  const db = getDb();
  // One RSVP per name: resubmitting the same name updates instead of duplicating.
  const existing = db
    .prepare('SELECT * FROM guests WHERE name = ? COLLATE NOCASE')
    .get(name) as GuestRow | undefined;

  let id: number;
  if (existing) {
    db.prepare(
      "UPDATE guests SET name = ?, count = ?, is_coming = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(name, count, isComing, existing.id);
    id = existing.id;
  } else {
    const result = db
      .prepare('INSERT INTO guests (name, count, is_coming) VALUES (?, ?, ?)')
      .run(name, count, isComing);
    id = Number(result.lastInsertRowid);
  }

  const row = db.prepare('SELECT * FROM guests WHERE id = ?').get(id) as GuestRow;
  return NextResponse.json(rowToGuest(row), { status: existing ? 200 : 201 });
}

export async function DELETE() {
  getDb().prepare('DELETE FROM guests').run();
  return NextResponse.json({ ok: true });
}
