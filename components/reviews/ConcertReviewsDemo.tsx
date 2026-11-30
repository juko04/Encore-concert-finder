import React from 'react';
import Link from 'next/link';
import {
  findDemoArtist,
  findDemoPairing,
  findDemoVenue,
  subjectHref,
  type DemoRow,
  type DemoSubject,
} from '@/lib/reviews-demo/data';
import { scoreTintColor } from '@/components/index/ScoreTiles';
import { RatingPill } from './RatingPill';
import { SampleDataTag } from './DemoBanner';

interface Matches {
  artist: DemoSubject | null;
  venue: DemoSubject | null;
}

function matchSubjects(
  headlinerName: string,
  venueName?: string | null,
): Matches {
  return {
    artist: findDemoArtist(headlinerName),
    venue: findDemoVenue(venueName),
  };
}

/** Small rating chips for the hero badge row. Renders nothing when no sample data matches. */
export function ConcertReviewChips({
  headlinerName,
  venueName,
}: {
  headlinerName: string;
  venueName?: string | null;
}) {
  const { artist, venue } = matchSubjects(headlinerName, venueName);
  const chips = [
    artist && { label: 'Artist', subject: artist },
    venue && { label: 'Venue', subject: venue },
  ].filter(Boolean) as Array<{ label: string; subject: DemoSubject }>;
  if (chips.length === 0) return null;

  return (
    <>
      {chips.map(({ label, subject }) => (
        <span
          key={label}
          data-testid={`review-chip-${label.toLowerCase()}`}
          title="Sample data for the reviews demo"
          className="rounded-md px-2.5 py-0.5 text-xs font-semibold text-zinc-900"
          style={{ backgroundColor: scoreTintColor(subject.rating * 20, 0.78) }}
        >
          {label} ★ {subject.rating.toFixed(1)} · {subject.reviewCount} sample
          reviews
        </span>
      ))}
    </>
  );
}

function InsightCard({
  title,
  rows,
  children,
}: {
  title: string;
  rows: DemoRow[];
  children?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-zinc-200/90 bg-white p-6">
      <div className="flex items-center gap-3">
        <h3 className="text-xl font-bold text-zinc-900">{title}</h3>
        <SampleDataTag />
      </div>
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex gap-4 border-t border-zinc-100 pt-3.5"
        >
          <div className="w-36 shrink-0 text-sm font-bold text-zinc-600">
            {row.label}
          </div>
          <div className="text-[15px] leading-snug text-zinc-800">
            {row.value}
          </div>
        </div>
      ))}
      {children}
    </section>
  );
}

function ReviewCard({
  kind,
  name,
  rating,
  reviewCount,
  tags,
  quote,
  href,
}: {
  kind: string;
  name: string;
  rating: number;
  reviewCount: number;
  tags: string[];
  quote: string;
  href?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
            {kind}
          </div>
          <div className="mt-0.5 text-lg font-bold text-zinc-900">{name}</div>
        </div>
        <RatingPill rating={rating} textClassName="text-xl" />
      </div>
      <div className="text-[13px] text-zinc-500">
        {reviewCount} sample reviews
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span
            key={t}
            className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-xs font-semibold"
          >
            {t}
          </span>
        ))}
      </div>
      <p className="text-sm leading-relaxed text-zinc-700">
        &ldquo;{quote}&rdquo;
      </p>
    </>
  );
  const className =
    'flex flex-col gap-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-5';
  return href ? (
    <Link href={href} className={`${className} hover:bg-zinc-100`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/**
 * Review summaries for the concert page. Sample data only: it shows when the headliner and/or
 * venue match a demo fixture, otherwise an honest "not enough reviews" state.
 */
export function ConcertReviewsDemoSection({
  headlinerName,
  venueName,
}: {
  headlinerName: string;
  venueName?: string | null;
}) {
  const { artist, venue } = matchSubjects(headlinerName, venueName);
  const pairing = findDemoPairing(artist, venue);

  if (!artist && !venue) {
    return (
      <section
        data-testid="concert-reviews-demo"
        className="flex flex-col gap-3 rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <h2 className="text-2xl font-bold text-zinc-900">
            What attendees say
          </h2>
          <SampleDataTag />
        </div>
        <p className="text-[15px] text-zinc-600">
          No reviews yet for {headlinerName}
          {venueName ? ` or ${venueName}` : ''}. Averages appear once there are
          at least 3 reviews. This is a demo preview.
        </p>
        <Link
          href="/reviews"
          className="self-start text-sm font-semibold text-zinc-900 hover:underline"
        >
          See the reviews demo →
        </Link>
      </section>
    );
  }

  return (
    <div data-testid="concert-reviews-demo" className="flex flex-col gap-6">
      <section className="flex flex-col gap-5 rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-zinc-900">
              What attendees say
            </h2>
            <SampleDataTag />
          </div>
          <Link
            href={venue ? subjectHref(venue) : '/reviews'}
            className="text-sm font-semibold text-zinc-900 hover:underline"
          >
            See all reviews →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {artist && (
            <ReviewCard
              kind="Artist"
              name={artist.name}
              rating={artist.rating}
              reviewCount={artist.reviewCount}
              tags={artist.tags}
              quote={artist.quote}
              href={subjectHref(artist)}
            />
          )}
          {venue && (
            <ReviewCard
              kind="Venue"
              name={venue.name}
              rating={venue.rating}
              reviewCount={venue.reviewCount}
              tags={venue.tags}
              quote={venue.quote}
              href={subjectHref(venue)}
            />
          )}
          {pairing && artist && venue && (
            <ReviewCard
              kind="Artist at this venue"
              name={`${artist.name} at ${venue.name}`}
              rating={pairing.rating}
              reviewCount={pairing.reviewCount}
              tags={pairing.tags}
              quote={pairing.quote}
            />
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {artist && (
          <InsightCard title="Know the artist" rows={artist.insightRows} />
        )}
        {venue && (
          <InsightCard title="Plan your night" rows={venue.insightRows}>
            {venue.valueCheck && (
              <div className="flex items-center gap-4 border-t border-zinc-100 pt-3.5">
                <div className="w-36 shrink-0 text-sm font-bold text-zinc-600">
                  Value check
                </div>
                <div className="flex-1">
                  <div className="text-[15px] text-zinc-800">
                    {venue.valueCheck.yes} of {venue.valueCheck.total} sample
                    reviewers said it was worth the price
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-zinc-200">
                    <div
                      className="h-2 rounded-full bg-emerald-600"
                      style={{
                        width: `${(venue.valueCheck.yes / venue.valueCheck.total) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </InsightCard>
        )}
      </div>
    </div>
  );
}
