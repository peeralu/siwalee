import { MongoClient, type Collection } from 'mongodb';

// One RSVP document per guest. Mongo generates _id (ObjectId); the client sees
// it as a string `id`.
export type GuestDoc = {
  name: string;
  count: number;
  isComing: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Guest = {
  id: string;
  name: string;
  count: number;
  isComing: boolean;
};

export function docToGuest(doc: GuestDoc & { _id: { toString(): string } }): Guest {
  return {
    id: doc._id.toString(),
    name: doc.name,
    count: doc.count,
    isComing: doc.isComing,
  };
}

export function clampCount(value: unknown): number {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(n, 1), 30);
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || 'siwalee';

// Cache the connect() promise on globalThis so dev hot-reloads and serverless
// warm invocations reuse a single connection pool instead of dialing Atlas on
// every request.
const globalForMongo = globalThis as unknown as {
  __guestClient?: Promise<MongoClient>;
};

function clientPromise(): Promise<MongoClient> {
  if (!uri) throw new Error('MONGODB_URI is not set');
  if (!globalForMongo.__guestClient) {
    globalForMongo.__guestClient = new MongoClient(uri).connect().catch((err) => {
      // Don't cache a failed connection — otherwise a transient failure (e.g.
      // Atlas IP not yet allow-listed on first hit) poisons the cache and every
      // later request 500s until the container restarts. Clear it so the next
      // request retries.
      globalForMongo.__guestClient = undefined;
      throw err;
    });
  }
  return globalForMongo.__guestClient;
}

export async function getGuests(): Promise<Collection<GuestDoc>> {
  const client = await clientPromise();
  return client.db(dbName).collection<GuestDoc>('guests');
}
