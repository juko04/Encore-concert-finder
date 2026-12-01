/** @vitest-environment jsdom */

import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scoreEvent } from '@/lib/recommendation/engine';
import { toFactorDetail } from '@/components/index/factor-detail';
import { ScoreTiles } from '@/components/index/ScoreTiles';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';
import type { ScoringContext } from '@/lib/recommendation/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

afterEach(cleanup);

const event = {
  id: 'e1',
  title: 'Show',
  venueName: 'Room',
  city: 'Denver',
  region: 'CO',
  lat: 39.74,
  lng: -104.99,
  localStartDate: '2026-12-20',
  timezone: 'America/Denver',
  startTimePrecision: 'date_only',
  status: 'scheduled',
  minPrice: 20,
  currency: 'USD',
  artists: [{ id: 'a1', name: 'Fav', billingPosition: 'headliner' }],
} as unknown as CanonicalEventSummary;

const favorite = {
  userId: 'u',
  artistId: 'a1',
  artistName: 'Fav',
  preferenceLevel: 'favorite',
} as unknown as ScoringContext['artistPreferences'][number];

function context(extra: Partial<ScoringContext> = {}): ScoringContext {
  return {
    artistPreferences: [favorite],
    referenceDate: '2026-12-01',
    ...extra,
  };
}

const home = { lat: 39.74, lng: -104.99 };
const budget = { maxNormalTicketPrice: 60, maxFavoriteArtistPrice: 100 };

describe('missing data in the match score', () => {
  it('leaves distance out when the viewer has no home location', () => {
    const { scoredEvent } = scoreEvent(
      event,
      context({ budgetOverride: budget }),
    );
    const { distance, price, artist } = scoredEvent.factors;

    expect(distance.exclusion).toBe('no_user_location');
    expect(distance.weight).toBe(0);
    expect(distance.weightedContribution).toBe(0);
    expect(artist.weight + price.weight).toBeCloseTo(100, 0);
    // (100 artist * 55 + 85 price * 20) / 75
    expect(scoredEvent.score).toBe(96);
    expect(scoredEvent.explanation).not.toMatch(/location/i);
  });

  it('keeps the same order between shows when distance is left out', () => {
    const ctx = context({ budgetOverride: budget });
    const cheap = scoreEvent(event, ctx).scoredEvent.score;
    const dear = scoreEvent({ ...event, minPrice: 140 }, ctx).scoredEvent.score;
    expect(cheap).toBeGreaterThan(dear);
  });

  it('leaves price out when no budget is set, even for a free show', () => {
    const { scoredEvent } = scoreEvent(
      { ...event, minPrice: 0, eventKind: 'free_event' },
      context({ locationOverride: home }),
    );
    expect(scoredEvent.factors.price.exclusion).toBe('no_user_budget');
    expect(scoredEvent.factors.price.weight).toBe(0);
    expect(scoredEvent.explanation).not.toMatch(/free|price/i);
  });

  it('counts a show with no listed price as average', () => {
    const { scoredEvent } = scoreEvent(
      { ...event, minPrice: null },
      context({ locationOverride: home, budgetOverride: budget }),
    );
    expect(scoredEvent.factors.price.exclusion).toBeUndefined();
    expect(scoredEvent.factors.price.weight).toBe(20);
    expect(scoredEvent.factors.price.weightedContribution).toBe(10);
    expect(toFactorDetail(scoredEvent.factors.price).missing).toEqual({
      kind: 'average',
      message: 'No price listed, counted as average',
    });
  });

  it('shows what to set up instead of a number', () => {
    const { scoredEvent } = scoreEvent(event, context());
    render(
      <ScoreTiles
        overallScore={scoredEvent.score}
        factors={{
          artist: toFactorDetail(scoredEvent.factors.artist),
          distance: toFactorDetail(scoredEvent.factors.distance),
          price: toFactorDetail(scoredEvent.factors.price),
        }}
      />,
    );

    const distanceTile = screen.getByTestId('score-tile-distance');
    expect(distanceTile).toHaveTextContent('Set your city to score distance');
    expect(distanceTile).not.toHaveTextContent('/100');
    expect(screen.getByRole('link', { name: 'Set budget' })).toHaveAttribute(
      'href',
      '/preferences',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Set location' }));
    expect(
      screen.getByRole('dialog', { name: /choose your city/i }),
    ).toBeInTheDocument();
  });
});
