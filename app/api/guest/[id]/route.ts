import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { clampCount, docToGuest, getGuests } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Treat an unrecognizable id as "not found" so the client falls back to POST
  // (e.g. stale numeric ids left in localStorage by the old SQLite schema).
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  const oid = new ObjectId(id);

  const guests = await getGuests();
  const existing = await guests.findOne({ _id: oid });
  if (!existing) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const name =
    typeof body?.name === 'string' && body.name.trim() ? body.name.trim() : existing.name;
  const count = clampCount(body?.count ?? existing.count);
  const isComing = body?.isComing === undefined ? existing.isComing : !!body.isComing;

  await guests.updateOne(
    { _id: oid },
    { $set: { name, count, isComing, updatedAt: new Date() } },
  );

  return NextResponse.json(docToGuest({ ...existing, name, count, isComing }));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  const guests = await getGuests();
  const result = await guests.deleteOne({ _id: new ObjectId(id) });
  if (result.deletedCount === 0) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
