import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';
import { applyOwnPrices, parseOwnPrice } from '@/lib/prices/own-price';
import { rankEvents } from '@/lib/recommendation/engine';
import { loadOwnPrices } from '@/lib/repositories/user-event-price-repository';

const getAuthenticatedUser = vi.fn();
const upsert = vi.fn();
const remove = vi.fn();

vi.mock('@/lib/auth/session', () => ({
  getAuthenticatedUser: () => getAuthenticatedUser(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    from: () => ({
      upsert,
      delete: () => ({ eq: () => ({ eq: remove }) }),
    }),
  }),
}));

import { saveTicketPriceAction } from '@/app/concerts/price-actions';

const EVENT_ID = 'f1437829-e308-42b7-bc65-32e88d5e493b';

const show = (
  overrides: Partial<CanonicalEventSummary> = {},
): CanonicalEventSummary => ({
  id: EVENT_ID,
  title: 'Show',
  venueName: 'Room',
  localStartDate: '2027-02-19',
  timezone: 'America/Denver',
  startTimePrecision: 'date_only',
  status: 'scheduled',
  artists: [],
  minPrice: null,
  maxPrice: null,
  ...overrides,
});

const mine = (entries: Array<[string, number]> = []) => ({
  viewerId: 'user-1',
  byEventId: new Map(entries),
});

describe('parseOwnPrice', () => {
  it('reads the ways people type a price', () => {
    expect(parseOwnPrice('45')).toBe(45);
    expect(parseOwnPrice(' $45.50 ')).toBe(45.5);
    expect(parseOwnPrice('1,200')).toBe(1200);
  });

  it('rejects anything that is not a price above $0', () => {
    for (const input of [
      '',
      '0',
      '-5',
      'free',
      '45.505',
      '10001',
      '4e2',
      null,
    ]) {
      expect(parseOwnPrice(input)).toBeNull();
    }
  });
});

describe('applyOwnPrices', () => {
  it('leaves everything untouched for guests', () => {
    const [event] = applyOwnPrices([show()], null);
    expect(event.priceEntry).toBeUndefined();
  });

  it('offers entry on a show with no listed price', () => {
    const [event] = applyOwnPrices([show()], mine());
    expect(event.priceEntry).toEqual({ viewerId: 'user-1', saved: null });
    expect(event.minPrice).toBeNull();
  });

  it('shows the saved price, including on scored events', () => {
    const prices = mine([[EVENT_ID, 45]]);
    const [plain] = applyOwnPrices([show()], prices);
    expect(plain).toMatchObject({ minPrice: 45, maxPrice: 45 });
    const [scored] = applyOwnPrices([{ event: show(), score: 50 }], prices);
    expect(scored.event.priceEntry?.saved).toBe(45);
  });

  it('never overrides a listed price or a free event', () => {
    const prices = mine([[EVENT_ID, 45]]);
    const [listed] = applyOwnPrices(
      [show({ minPrice: 80, maxPrice: 90 })],
      prices,
    );
    expect(listed.minPrice).toBe(80);
    expect(listed.priceEntry).toBeUndefined();
    const [free] = applyOwnPrices([show({ eventKind: 'free_event' })], prices);
    expect(free.priceEntry).toBeUndefined();
  });

  it('gives the same result when applied twice', () => {
    const prices = mine([[EVENT_ID, 45]]);
    const once = applyOwnPrices([show()], prices);
    expect(applyOwnPrices(once, prices)).toEqual(once);
  });
});

describe('scoring with a saved price', () => {
  it('scores the price against the budget and says where it came from', () => {
    const result = rankEvents(
      applyOwnPrices([show()], mine([[EVENT_ID, 20]])),
      {
        userProfile: {
          id: 'user-1',
          homeLatApprox: null,
          homeLngApprox: null,
          defaultRadiusMiles: 25,
          maxSpontaneousPrice: 100,
          maxNormalTicketPrice: 100,
          maxFavoriteArtistPrice: 100,
          travelWillingness: null,
          recommendationPreset: 'balanced',
          createdAt: '2026-11-01T00:00:00Z',
          updatedAt: '2026-11-01T00:00:00Z',
        },
        artistPreferences: [],
        referenceDate: '2026-12-01',
      },
    );
    const [scored] = [...result.recommendations, ...result.exploratory];
    // 85 is the price factor's top score: well under budget.
    expect(scored.factors.price.score).toBe(85);
    expect(scored.factors.price.isAvailable).toBe(true);
    expect(scored.factors.price.explanation).toContain(
      'based on the price you entered',
    );
  });
});

describe('loadOwnPrices', () => {
  it('returns null for guests and when the prices cannot be loaded', async () => {
    expect(await loadOwnPrices(null, {} as never)).toBeNull();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = {
      from: () => {
        throw new Error('relation "user_event_prices" does not exist');
      },
    };
    expect(await loadOwnPrices('user-1', broken as never)).toBeNull();
    warn.mockRestore();
  });
});

describe('saveTicketPriceAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAuthenticatedUser.mockResolvedValue({ id: 'user-1' });
    upsert.mockResolvedValue({ error: null });
    remove.mockResolvedValue({ error: null });
  });

  it('refuses guests', async () => {
    getAuthenticatedUser.mockResolvedValue(null);
    expect(await saveTicketPriceAction(EVENT_ID, '45')).toMatchObject({
      ok: false,
    });
    expect(upsert).not.toHaveBeenCalled();
  });

  it('rejects a bad show id or price without writing', async () => {
    expect((await saveTicketPriceAction('nope', '45')).ok).toBe(false);
    expect((await saveTicketPriceAction(EVENT_ID, '0')).ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
  });

  it('saves under the signed-in user', async () => {
    expect(await saveTicketPriceAction(EVENT_ID, '$45')).toEqual({
      ok: true,
      saved: 45,
    });
    expect(upsert.mock.calls[0][0]).toMatchObject({
      user_id: 'user-1',
      event_id: EVENT_ID,
      price: 45,
    });
  });

  it('removes a saved price', async () => {
    expect(await saveTicketPriceAction(EVENT_ID, null)).toEqual({
      ok: true,
      saved: null,
    });
    expect(remove).toHaveBeenCalled();
  });

  it('reports a failed write', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    upsert.mockResolvedValue({ error: { message: 'boom' } });
    expect((await saveTicketPriceAction(EVENT_ID, '45')).ok).toBe(false);
    error.mockRestore();
  });
});
