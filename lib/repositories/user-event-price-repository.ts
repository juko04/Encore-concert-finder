import type { SupabaseClient } from '@supabase/supabase-js';
import type { OwnPrices } from '@/lib/prices/own-price';

const TABLE = 'user_event_prices';
const LOAD_LIMIT = 1000;

/** The signed-in user's saved ticket prices. Row Level Security limits every query to them. */
export class SupabaseUserEventPriceRepository {
  constructor(private client: SupabaseClient) {}

  async listForUser(userId: string): Promise<Map<string, number>> {
    const { data, error } = await this.client
      .from(TABLE)
      .select('event_id, price')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(LOAD_LIMIT);
    if (error) throw new Error(error.message);
    return new Map(
      (data ?? []).map((row) => [String(row.event_id), Number(row.price)]),
    );
  }

  async save(userId: string, eventId: string, price: number): Promise<void> {
    const { error } = await this.client.from(TABLE).upsert(
      {
        user_id: userId,
        event_id: eventId,
        price,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,event_id' },
    );
    if (error) throw new Error(error.message);
  }

  async remove(userId: string, eventId: string): Promise<void> {
    const { error } = await this.client
      .from(TABLE)
      .delete()
      .eq('user_id', userId)
      .eq('event_id', eventId);
    if (error) throw new Error(error.message);
  }
}

/**
 * Loads a viewer's saved prices. Fail-soft: guests, and any load failure (for example a database
 * without the table yet), yield null, which simply hides price entry.
 */
export async function loadOwnPrices(
  userId: string | null | undefined,
  client: SupabaseClient | null | undefined,
): Promise<OwnPrices | null> {
  if (!userId || !client) return null;
  try {
    const byEventId = await new SupabaseUserEventPriceRepository(
      client,
    ).listForUser(userId);
    return { viewerId: userId, byEventId };
  } catch (err) {
    console.warn('[ticket-prices] could not load saved prices:', err);
    return null;
  }
}
