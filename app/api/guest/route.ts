import { NextResponse } from 'next/server';
import { clampCount, docToGuest, getGuests, type GuestDoc } from '@/lib/db';
import type { WithId } from 'mongodb';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guests = await getGuests();
  const docs = await guests.find().sort({ _id: 1 }).toArray();
  return NextResponse.json(docs.map(docToGuest));
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ error: 'name is required' }, { status: 400 });
  }
  const count = clampCount(body?.count ?? 1);
  const isComing = !!body?.isComing;
  const now = new Date();

  const guests = await getGuests();
  // One RSVP per name (case-insensitive): resubmitting the same name updates the
  // existing doc instead of duplicating.
  const result = await guests.findOneAndUpdate(
    { name },
    {
      $set: { name, count, isComing, updatedAt: now },
      $setOnInsert: { createdAt: now },
    },
    {
      upsert: true,
      returnDocument: 'after',
      collation: { locale: 'en', strength: 2 },
      includeResultMetadata: true,
    },
  );

  const doc = result.value as WithId<GuestDoc>;
  const created = !!result.lastErrorObject?.upserted;
  return NextResponse.json(docToGuest(doc), { status: created ? 201 : 200 });
}

export async function DELETE() {
  const guests = await getGuests();
  await guests.deleteMany({});
  return NextResponse.json({ ok: true });
}
