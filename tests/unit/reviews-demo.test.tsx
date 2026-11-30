// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { isReviewsDemoEnabled } from '@/lib/reviews-demo/guard';
import {
  DEMO_VENUES,
  findDemoArtist,
  findDemoPairing,
  findDemoSubject,
  findDemoVenue,
  subjectHref,
} from '@/lib/reviews-demo/data';
import { DemoBanner } from '@/components/reviews/DemoBanner';
import { ReviewsHub } from '@/components/reviews/ReviewsHub';
import { SubjectProfile } from '@/components/reviews/SubjectProfile';
import { JournalClient } from '@/components/reviews/JournalClient';
import {
  ConcertReviewChips,
  ConcertReviewsDemoSection,
} from '@/components/reviews/ConcertReviewsDemo';

vi.mock('next/navigation', () => ({ usePathname: () => '/reviews' }));

describe('isReviewsDemoEnabled', () => {
  it('is on by default in development, off with flag=false', () => {
    expect(isReviewsDemoEnabled({ nodeEnv: 'development' })).toBe(true);
    expect(
      isReviewsDemoEnabled({ nodeEnv: 'development', flag: 'false' }),
    ).toBe(false);
  });
  it('stays off in production and test unless explicitly enabled', () => {
    expect(isReviewsDemoEnabled({ nodeEnv: 'production' })).toBe(false);
    expect(isReviewsDemoEnabled({ nodeEnv: 'test' })).toBe(false);
    expect(isReviewsDemoEnabled({ nodeEnv: 'production', flag: 'true' })).toBe(
      true,
    );
  });
});

describe('demo data lookups', () => {
  it('matches names ignoring case and punctuation', () => {
    expect(findDemoVenue('the CHURCH nightclub')?.slug).toBe(
      'the-church-nightclub',
    );
    expect(findDemoArtist('Ely  Oaks')?.slug).toBe('ely-oaks');
    expect(findDemoVenue('Unknown Hall')).toBeNull();
    expect(findDemoVenue(null)).toBeNull();
  });
  it('finds subjects by kind and slug and builds hrefs', () => {
    const venue = findDemoSubject('venue', 'ogden-theatre');
    expect(venue && subjectHref(venue)).toBe('/reviews/venues/ogden-theatre');
    expect(findDemoSubject('artist', 'ogden-theatre')).toBeNull();
  });
  it('returns a pairing only for a known artist and venue combination', () => {
    const artist = findDemoArtist('Ely Oaks');
    expect(
      findDemoPairing(artist, findDemoVenue('The Church Nightclub')),
    ).not.toBeNull();
    expect(findDemoPairing(artist, findDemoVenue('Ogden Theatre'))).toBeNull();
    expect(findDemoPairing(null, null)).toBeNull();
  });
});

describe('reviews pages', () => {
  it('shows the demo banner', () => {
    render(<DemoBanner />);
    expect(screen.getByTestId('reviews-demo-banner').textContent).toMatch(
      /not live/i,
    );
  });

  it('hub lists venues linking to profiles, and switches to artists', () => {
    const { rerender } = render(<ReviewsHub tab="venues" />);
    const card = screen.getByTestId('review-card-the-church-nightclub');
    expect(card.getAttribute('href')).toBe(
      '/reviews/venues/the-church-nightclub',
    );
    expect(
      screen.getAllByRole('link', { name: /log a show/i }).length,
    ).toBeGreaterThan(0);
    rerender(<ReviewsHub tab="artists" />);
    expect(
      screen.getByTestId('review-card-ely-oaks').getAttribute('href'),
    ).toBe('/reviews/artists/ely-oaks');
  });

  it('profile shows rating, category breakdown and labels reviewers as samples', () => {
    render(<SubjectProfile subject={DEMO_VENUES[0]} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'The Church Nightclub',
    );
    expect(screen.getByTestId('sample-data-tag')).toBeTruthy();
    expect(
      within(
        screen.getByRole('list', { name: /rating breakdown/i }),
      ).getAllByRole('listitem'),
    ).toHaveLength(5);
    expect(screen.getAllByText(/Sample reviewer/).length).toBeGreaterThan(0);
  });

  it('journal adds an in-memory entry marked as not saved', () => {
    render(<JournalClient />);
    expect(screen.getAllByTestId('journal-entry')).toHaveLength(3);
    fireEvent.change(screen.getByLabelText('Your notes'), {
      target: { value: 'Loud and great' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }));
    const entries = screen.getAllByTestId('journal-entry');
    expect(entries).toHaveLength(4);
    expect(entries[0].textContent).toContain('Loud and great');
    expect(entries[0].textContent).toMatch(/not saved/i);
  });
});

describe('concert page review sections', () => {
  it('renders chips only when a fixture matches', () => {
    const { container, rerender } = render(
      <ConcertReviewChips
        headlinerName="Ely Oaks"
        venueName="The Church Nightclub"
      />,
    );
    expect(screen.getByTestId('review-chip-artist').textContent).toContain(
      '4.5',
    );
    expect(screen.getByTestId('review-chip-venue').textContent).toContain(
      'sample',
    );
    rerender(<ConcertReviewChips headlinerName="Nobody" venueName="Nowhere" />);
    expect(container.textContent).toBe('');
  });

  it('shows attendee, artist and venue sections for a matched show', () => {
    render(
      <ConcertReviewsDemoSection
        headlinerName="Ely Oaks"
        venueName="The Church Nightclub"
      />,
    );
    expect(screen.getByText('What attendees say')).toBeTruthy();
    expect(screen.getByText('Know the artist')).toBeTruthy();
    expect(screen.getByText('Plan your night')).toBeTruthy();
    expect(
      screen.getAllByTestId('sample-data-tag').length,
    ).toBeGreaterThanOrEqual(3);
  });

  it('shows an honest empty state with no fixtures', () => {
    render(
      <ConcertReviewsDemoSection headlinerName="Nobody" venueName="Nowhere" />,
    );
    expect(screen.getByTestId('concert-reviews-demo').textContent).toMatch(
      /No reviews yet/,
    );
    expect(screen.queryByText('Know the artist')).toBeNull();
  });
});
