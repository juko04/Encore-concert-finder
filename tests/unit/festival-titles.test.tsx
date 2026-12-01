/** @vitest-environment jsdom */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';
import { toIndexEventItem } from '@/components/index/types';
import { DiscoverEventCard } from '@/components/discover-home/DiscoverEventCard';
import { artistsBelowTitle } from '@/lib/events/lineup';
import { sortArtistsByAffinity } from '@/lib/recommendation/artist-affinity';

const artist = (name: string, extra: object = {}) => ({
  id: name,
  name,
  billingPosition: 'unknown' as const,
  ...extra,
});

/** A five-act festival day, as Ticketmaster listed the first day of a real one. */
const festivalDay: CanonicalEventSummary = {
  id: 'fest-day-1',
  title: 'Palm Tree Music Festival',
  eventKind: 'festival',
  venueName: 'Rio Grande Park',
  localStartDate: '2027-02-19',
  timezone: 'America/Denver',
  startTimePrecision: 'date_only',
  status: 'scheduled',
  artists: [
    artist('The Chainsmokers'),
    artist('The Martinez Brothers'),
    artist('Disco Lines', {
      affinity: { score: 70, level: 'spotify', spotifyRank: 2 },
    }),
    artist('Chloe Caillet'),
    artist('Frank Walker', {
      affinity: { score: 100, level: 'favorite' },
    }),
  ],
};

describe('festival titles', () => {
  it('titles a small festival bill by the festival, not its first artist', () => {
    expect(toIndexEventItem(festivalDay).headlinerName).toBe(
      'Palm Tree Music Festival',
    );
  });

  it('keeps the festival name even when the source labels a headliner', () => {
    const item = toIndexEventItem({
      ...festivalDay,
      artists: [artist('Fisher', { billingPosition: 'headliner' })],
    });
    expect(item.headlinerName).toBe('Palm Tree Music Festival');
    expect(artistsBelowTitle(item, item.headlinerName)).toHaveLength(1);
  });

  it('still titles an ordinary concert by its first artist', () => {
    const item = toIndexEventItem({ ...festivalDay, eventKind: 'concert' });
    expect(item.headlinerName).toBe('The Chainsmokers');
  });

  it('lists the whole lineup underneath, favorites first', () => {
    render(<DiscoverEventCard event={toIndexEventItem(festivalDay)} />);
    expect(screen.getByRole('heading').textContent).toBe(
      'Palm Tree Music Festival',
    );
    expect(screen.getByTestId('support-acts').textContent).toMatch(
      /^Featuring .*Frank Walker.*Disco Lines.*The Chainsmokers, The Martinez Brothers, Chloe Caillet$/,
    );
  });

  it('puts source-labelled headliners before the rest and drops the event-named entry', () => {
    const acts = artistsBelowTitle(
      {
        eventKind: 'festival',
        title: 'Sound Fest',
        artists: [
          artist('Sound Fest', { billingPosition: 'headliner' }),
          artist('Opener'),
          artist('Big Name', { billingPosition: 'headliner' }),
        ],
      },
      'Sound Fest',
    );
    expect(acts.map((a) => a.name)).toEqual(['Big Name', 'Opener']);
  });

  it('orders equally rated artists by listening rank', () => {
    const spotify = (spotifyRank: number) => ({
      affinity: { score: 70, level: 'spotify' as const, spotifyRank },
    });
    const sorted = sortArtistsByAffinity([
      { name: 'Third', ...spotify(3) },
      { name: 'First', ...spotify(1) },
    ]);
    expect(sorted.map((a) => a.name)).toEqual(['First', 'Third']);
  });
});
