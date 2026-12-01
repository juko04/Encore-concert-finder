/** @vitest-environment jsdom */

import React, { StrictMode } from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CalendarClient } from '@/components/calendar/CalendarClient';
import { SavedWatchlistClient } from '@/components/index/SavedWatchlistClient';
import { useWatchlist } from '@/components/index/useWatchlist';
import { EventCard } from '@/components/index/EventCard';
import { EventListItem } from '@/components/index/EventListItem';
import { toIndexEventItem } from '@/components/index/types';
import {
  CALENDAR_PAGE_SIZE,
  loadCalendarMonthEvents,
} from '@/lib/discover/calendar-events';
import { getMonthGridRange } from '@/lib/utils/calendar-month';
import type { ICatalogRepository } from '@/lib/repositories/interfaces';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';

const SEPT_ID = '11111111-1111-4111-8111-111111111111';
const NOV_ID = '22222222-2222-4222-8222-222222222222';

function show(
  id: string,
  title: string,
  localStartDate: string,
): CanonicalEventSummary {
  return {
    id,
    title,
    venueName: 'Mission Ballroom',
    venueId: 'v-mission',
    city: 'Denver',
    region: 'CO',
    localStartDate,
    startsAt: `${localStartDate}T20:00:00-06:00`,
    timezone: 'America/Denver',
    startTimePrecision: 'instant',
    status: 'scheduled',
    eventKind: 'concert',
    artists: [{ id: `a-${id}`, name: title, billingPosition: 'headliner' }],
  } as unknown as CanonicalEventSummary;
}

const jsonResponse = (body: unknown, ok = true) =>
  ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response;

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('calendar month loading', () => {
  it('covers the whole Sunday-to-Saturday month grid', () => {
    // September 2026 starts on a Tuesday and ends on a Wednesday.
    expect(getMonthGridRange(2026, 8)).toEqual({
      fromDate: '2026-08-30',
      toDate: '2026-10-03',
    });
  });

  it('reads every page of a busy month instead of stopping at a fixed total', async () => {
    const full = Array.from({ length: CALENDAR_PAGE_SIZE }, (_, i) =>
      show(`id-${i}`, `Show ${i}`, '2026-09-10'),
    );
    const listEvents = vi
      .fn()
      .mockResolvedValueOnce(full)
      .mockResolvedValueOnce([show(SEPT_ID, 'Last', '2026-09-30')]);

    const events = await loadCalendarMonthEvents(
      { listEvents } as unknown as ICatalogRepository,
      2026,
      8,
    );

    expect(events).toHaveLength(CALENDAR_PAGE_SIZE + 1);
    expect(listEvents.mock.calls[1][0]).toMatchObject({
      fromDate: '2026-08-30',
      toDate: '2026-10-03',
      offset: CALENDAR_PAGE_SIZE,
    });
  });

  it('fetches a month when the viewer moves to it', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ events: [show(NOV_ID, 'October Act', '2026-10-15')] }),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <CalendarClient
        initialEvents={[show(SEPT_ID, 'September Act', '2026-09-20')]}
        initialMonth="2026-09"
        referenceDate="2026-09-20"
      />,
    );
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /next month/i }));

    await waitFor(() =>
      expect(screen.queryByRole('status')).not.toBeInTheDocument(),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/catalog/calendar?month=2026-10',
    );
  });

  it('offers a retry when a month cannot be loaded', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, false))
      .mockResolvedValue(jsonResponse({ events: [] }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <CalendarClient
        initialEvents={[]}
        initialMonth={null}
        referenceDate="2026-09-20"
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
    );
  });

  it('lets a show be saved from the calendar', async () => {
    render(
      <CalendarClient
        initialEvents={[show(SEPT_ID, 'September Act', '2026-09-20')]}
        referenceDate="2026-09-20"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /save september act/i }),
    );

    await waitFor(() =>
      expect(localStorage.getItem('encore_watchlist_ids')).toBe(
        JSON.stringify([SEPT_ID]),
      ),
    );
  });
});

describe('saved shows', () => {
  function SavedCount() {
    const { savedIds } = useWatchlist();
    return <p>{savedIds.length} saved</p>;
  }

  it('keeps stored shows through React development double-mounting', async () => {
    localStorage.setItem('encore_watchlist_ids', JSON.stringify([SEPT_ID]));

    render(
      <StrictMode>
        <SavedCount />
      </StrictMode>,
    );

    expect(await screen.findByText('1 saved')).toBeInTheDocument();
    expect(localStorage.getItem('encore_watchlist_ids')).toBe(
      JSON.stringify([SEPT_ID]),
    );
  });

  it('loads saved shows by id, however far ahead they are', async () => {
    localStorage.setItem(
      'encore_watchlist_ids',
      JSON.stringify([NOV_ID, 'not-an-id']),
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ events: [show(NOV_ID, 'Far Away Act', '2027-11-20')] }),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(<SavedWatchlistClient />);

    expect(
      await screen.findByRole('heading', { name: /far away act/i }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`/api/catalog/events?ids=${NOV_ID}`);
  });

  it('reports a failed load instead of claiming nothing is saved', async () => {
    localStorage.setItem('encore_watchlist_ids', JSON.stringify([NOV_ID]));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, false)));

    render(<SavedWatchlistClient />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not be loaded/i,
    );
    expect(screen.queryByText(/no saved shows/i)).not.toBeInTheDocument();
  });
});

describe('whole-card links', () => {
  const item = toIndexEventItem(show(SEPT_ID, 'September Act', '2026-09-20'));

  it.each([
    ['card', EventCard],
    ['list row', EventListItem],
  ])('stretches the title link over the whole %s', (_name, Component) => {
    const onToggleSave = vi.fn();
    render(<Component event={item} onToggleSave={onToggleSave} />);

    const title = screen.getByRole('link', { name: 'September Act' });
    expect(title).toHaveAttribute('href', `/concerts/${SEPT_ID}`);
    expect(title.className).toContain('after:absolute');
    expect(title.className).toContain('after:inset-0');

    // The heart stays its own control, above the stretched link.
    fireEvent.click(
      screen.getByRole('button', { name: /save september act/i }),
    );
    expect(onToggleSave).toHaveBeenCalledWith(SEPT_ID, 'September Act');
  });
});
