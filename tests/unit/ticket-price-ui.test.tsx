/** @vitest-environment jsdom */
import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const save = vi.fn();
vi.mock('@/app/concerts/price-actions', () => ({
  saveTicketPriceAction: (...args: unknown[]) => save(...args),
}));

import { DiscoverEventCard } from '@/components/discover-home/DiscoverEventCard';
import { TicketPrice } from '@/components/prices/TicketPrice';
import { toIndexEventItem } from '@/components/index/types';

// Each test uses its own show, because saved prices are remembered for the visit.
const show = (id: string, saved?: number | null) => ({
  id,
  headlinerName: 'Headliner',
  ticketUrl: 'https://tickets.example.com',
  ...(saved === undefined
    ? {}
    : {
        priceEntry: { viewerId: 'user-1', saved },
        minPrice: saved,
        maxPrice: saved,
      }),
});

describe('TicketPrice', () => {
  beforeEach(() => save.mockReset());
  afterEach(cleanup);

  it('offers nothing to guests', () => {
    render(<TicketPrice event={show('guest')} />);
    expect(screen.getByText('Check ticket prices')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('saves a typed price and marks it as the viewer’s own', async () => {
    save.mockResolvedValue({ ok: true, saved: 45 });
    const onSaved = vi.fn();
    render(<TicketPrice event={show('new', null)} onSaved={onSaved} />);
    fireEvent.click(screen.getByRole('button', { name: /Enter ticket price/ }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.getByText('$45')).toBeTruthy());
    expect(screen.getByText('your price')).toBeTruthy();
    expect(save).toHaveBeenCalledWith('new', '45');
    expect(onSaved).toHaveBeenCalled();
  });

  it('keeps the saved price when the card is shown again from older data', async () => {
    save.mockResolvedValue({ ok: true, saved: 30 });
    const first = render(<TicketPrice event={show('again', null)} />);
    fireEvent.click(screen.getByRole('button', { name: /Enter ticket price/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByText('$30')).toBeTruthy());
    first.unmount();

    render(<TicketPrice event={show('again', null)} />);
    expect(screen.getByText('$30')).toBeTruthy();
  });

  it('shows why a price was not saved and stays open', async () => {
    save.mockResolvedValue({ ok: false, error: 'Enter a price above $0.' });
    render(<TicketPrice event={show('bad', null)} />);
    fireEvent.click(screen.getByRole('button', { name: /Enter ticket price/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('above $0'),
    );
    expect(screen.getByRole('textbox')).toBeTruthy();
  });

  it('removes a saved price', async () => {
    save.mockResolvedValue({ ok: true, saved: null });
    render(<TicketPrice event={show('remove', 25)} />);
    fireEvent.click(
      screen.getByRole('button', { name: /Edit your ticket price/ }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(screen.getByText('Check ticket prices')).toBeTruthy(),
    );
    expect(save).toHaveBeenCalledWith('remove', null);
  });

  it('keeps the price button outside the card’s link', () => {
    const item = toIndexEventItem({
      id: 'card',
      title: 'Card Show',
      venueName: 'Room',
      localStartDate: '2027-02-19',
      timezone: 'America/Denver',
      startTimePrecision: 'date_only',
      status: 'scheduled',
      artists: [],
      priceEntry: { viewerId: 'user-1', saved: null },
    });
    render(<DiscoverEventCard event={item} />);
    const button = screen.getByRole('button', { name: /Enter ticket price/ });
    expect(button.closest('a')).toBeNull();
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      '/concerts/card',
    );
  });
});
