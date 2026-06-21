export const API_URL = '/api/guest';

export type Guest = {
  id?: string | number;
  name: string;
  count: number;
  isComing: boolean;
};

// API response shape has varied; normalize defensively.
export function normalizeGuests(raw: unknown): Guest[] {
  if (Array.isArray(raw)) return raw;
  const obj = raw as Record<string, Guest[] | undefined>;
  return obj.data || obj.guests || obj.result || [];
}
