/** @vitest-environment jsdom */

import React from 'react';
import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expandBackToBack,
  findBackToBackSets,
  replaceCombinedLink,
  splitBackToBack,
} from '@/lib/events/back-to-back';
import { toIndexEventItem } from '@/components/index/types';
import { EventCard } from '@/components/index/EventCard';
import { ConcertDetailClient } from '@/components/index/ConcertDetailClient';
import { CanonicalizationCoordinator } from '@/lib/entity-resolution/canonicalization-coordinator';
import { MemoryCatalogRepository } from '@/lib/repositories/memory-repositories';
import { loadFixtures } from '../fixtures/fixture-helper';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

afterEach(cleanup);

describe('back-to-back billing names', () => {
  it('splits only on b2b and b3b', () => {
    expect(splitBackToBack('BLiNKR b2b CharlieWonder')).toEqual([
      'BLiNKR',
      'CharlieWonder',
    ]);
    expect(splitBackToBack('A B3B B b3b C')).toEqual(['A', 'B', 'C']);
    for (const single of [
      'Simon & Garfunkel',
      'Sofi Tukker x Friends',
      'Florence and the Machine',
      'B2B',
      'The b2b',
      'Sub2bass',
    ]) {
      expect(splitBackToBack(single)).toEqual([single]);
    }
  });

  it('returns the same list when there is nothing to split', () => {
    const lineup = [{ name: 'One' }, { name: 'Two' }];
    expect(expandBackToBack(lineup, (a, name) => ({ ...a, name }))).toBe(
      lineup,
    );
  });

  it('finds the sets named in a title', () => {
    expect(findBackToBackSets('A b2b B w/ C', ['C', 'B', 'A'])).toEqual([
      ['A', 'B'],
    ]);
    expect(findBackToBackSets('A with B', ['A', 'B'])).toEqual([]);
  });

  it('swaps a combined artist for its performers in place', () => {
    const link = (artistId: string, sortOrder: number) => ({
      artistId,
      billingPosition: sortOrder === 1 ? 'headliner' : 'support',
      sortOrder,
    });
    const result = replaceCombinedLink(
      [link('ab', 1), link('c', 2), link('b', 3)],
      'ab',
      ['a', 'b'],
    );
    expect(result).toEqual([
      { artistId: 'a', billingPosition: 'headliner', sortOrder: 1 },
      { artistId: 'b', billingPosition: 'headliner', sortOrder: 2 },
      { artistId: 'c', billingPosition: 'support', sortOrder: 3 },
    ]);
  });
});

const summary = {
  id: 'b2b-event',
  title: 'BLiNKR b2b CharlieWonder',
  venueName: 'Larimer Lounge',
  localStartDate: '2026-12-20',
  timezone: 'America/Denver',
  startTimePrecision: 'date_only',
  status: 'scheduled',
  artists: [
    { id: 'a1', name: 'BLiNKR', billingPosition: 'headliner' },
    { id: 'a2', name: 'CharlieWonder', billingPosition: 'headliner' },
  ],
} as unknown as CanonicalEventSummary;

describe('back-to-back display', () => {
  it('titles the card with both performers and no repeated subtitle', () => {
    const item = toIndexEventItem(summary);
    expect(item.headlinerName).toBe('BLiNKR b2b CharlieWonder');

    render(<EventCard event={item} />);
    expect(
      screen.getByRole('heading', { name: 'BLiNKR b2b CharlieWonder' }),
    ).toBeInTheDocument();
    expect(screen.getByText('b2b').className).toContain('text-zinc-500');
    expect(screen.queryByText(summary.title)).not.toBeInTheDocument();
  });

  it('lists the two performers separately on the concert page', () => {
    render(<ConcertDetailClient event={summary} />);

    expect(screen.getAllByText('B2B set')).toHaveLength(2);
    expect(
      screen.getByText('Playing back to back with CharlieWonder'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Playing back to back with BLiNKR'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Favorite' })).toHaveLength(2);
  });
});

describe('back-to-back ingestion', () => {
  const base = loadFixtures().single_show;
  const candidate = {
    ...base,
    sourceEventId: 'b2b-1',
    title: 'BLiNKR b2b CharlieWonder',
    artistNames: ['BLiNKR b2b CharlieWonder'],
    artists: [
      {
        name: 'BLiNKR b2b CharlieWonder',
        billingPosition: 'headliner' as const,
        sortOrder: 1,
      },
    ],
  };
  let repo: MemoryCatalogRepository;
  let coordinator: CanonicalizationCoordinator;

  beforeEach(() => {
    repo = new MemoryCatalogRepository();
    coordinator = new CanonicalizationCoordinator(repo);
  });

  it('saves two headliners, and a re-sync adds nothing', async () => {
    const first = await coordinator.canonicalize(candidate);
    const second = await coordinator.canonicalize({
      ...candidate,
      id: crypto.randomUUID(),
    });

    expect(first.status).toBe('created');
    expect(second).toMatchObject({ status: 'matched', eventId: first.eventId });
    expect(repo.events.size).toBe(1);
    expect(repo.artists.size).toBe(2);
    const event = await repo.getEventById(first.eventId!);
    expect(event?.artists.map((a) => [a.name, a.billingPosition])).toEqual([
      ['BLiNKR', 'headliner'],
      ['CharlieWonder', 'headliner'],
    ]);
  });

  it('matches the same show from another listing without a source id', async () => {
    const first = await coordinator.canonicalize(candidate);
    const second = await coordinator.canonicalize({
      ...candidate,
      id: crypto.randomUUID(),
      sourceEventId: undefined,
      ticketUrl: undefined,
    });

    expect(second.eventId).toBe(first.eventId);
    expect(repo.events.size).toBe(1);
    expect(repo.artists.size).toBe(2);
  });
});
