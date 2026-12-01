'use server';

/**
 * Saves or removes the signed-in user's own ticket price for a show.
 * Invariants: the user always comes from the verified session (never from client input), input is
 * validated here, and Row Level Security limits the write to the user's own row.
 */

import { getAuthenticatedUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { SupabaseUserEventPriceRepository } from '@/lib/repositories/user-event-price-repository';
import { MAX_OWN_PRICE, parseOwnPrice } from '@/lib/prices/own-price';

export type SaveTicketPriceResult =
  { ok: true; saved: number | null } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `price` null removes the saved price. */
export async function saveTicketPriceAction(
  eventId: unknown,
  price: unknown,
): Promise<SaveTicketPriceResult> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, error: 'Sign in to save a ticket price.' };
  }
  if (typeof eventId !== 'string' || !UUID.test(eventId)) {
    return { ok: false, error: 'That show could not be found.' };
  }

  const parsed = price === null ? null : parseOwnPrice(price);
  if (price !== null && parsed === null) {
    return {
      ok: false,
      error: `Enter a price above $0 and up to $${MAX_OWN_PRICE.toLocaleString('en-US')}.`,
    };
  }

  try {
    const repo = new SupabaseUserEventPriceRepository(await createClient());
    if (parsed === null) await repo.remove(user.id, eventId);
    else await repo.save(user.id, eventId, parsed);
    return { ok: true, saved: parsed };
  } catch (err) {
    console.error('[saveTicketPriceAction] failed:', err);
    return {
      ok: false,
      error: 'Unable to save that price right now. Please try again.',
    };
  }
}
