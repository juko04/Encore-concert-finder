/**
 * Ticket prices a user typed in for shows with no listed price. Pure helpers: the saved value
 * stands in for the missing price in that user's own view and score, always marked as theirs.
 */

export const MAX_OWN_PRICE = 10000;

/** Present only for a signed-in viewer on a show that has no listed price. */
export interface PriceEntry {
  viewerId: string;
  /** The price this viewer saved, in USD; null when they have not saved one. */
  saved: number | null;
}

export interface OwnPrices {
  viewerId: string;
  byEventId: ReadonlyMap<string, number>;
}

/** Reads "45", "$45.50" or "1,200". Null for anything that is not a price above $0. */
export function parseOwnPrice(input: unknown): number | null {
  if (typeof input !== 'string' && typeof input !== 'number') return null;
  const text = String(input)
    .trim()
    .replace(/^\$\s*/, '')
    .replace(/,/g, '');
  if (!/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(text)) return null;
  const value = Number(text);
  return value > 0 && value <= MAX_OWN_PRICE ? value : null;
}

export function formatOwnPrice(price: number): string {
  return Number.isInteger(price) ? `$${price}` : `$${price.toFixed(2)}`;
}

interface Priceable {
  id: string;
  eventKind?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  currency?: string | null;
  priceEntry?: PriceEntry;
}

function applyToEvent<T extends Priceable>(event: T, prices: OwnPrices): T {
  // A price from a source always wins; free events need no price.
  if (event.eventKind === 'free_event') return event;
  if (event.minPrice != null || event.maxPrice != null) return event;
  const saved = prices.byEventId.get(event.id) ?? null;
  return {
    ...event,
    priceEntry: { viewerId: prices.viewerId, saved },
    ...(saved === null
      ? {}
      : { minPrice: saved, maxPrice: saved, currency: 'USD' }),
  };
}

/**
 * Applies a viewer's saved prices to plain or scored events. `null` (guest, or the prices could
 * not be loaded) leaves every event untouched, so no price entry is offered.
 */
export function applyOwnPrices<T>(
  events: readonly T[],
  prices: OwnPrices | null | undefined,
): T[] {
  if (!prices) return [...events];
  return events.map((item) => {
    const wrapper = item as { event?: Priceable };
    if (wrapper.event) {
      return { ...item, event: applyToEvent(wrapper.event, prices) };
    }
    return applyToEvent(item as T & Priceable, prices);
  });
}
