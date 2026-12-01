'use client';

import { TicketPrice } from '@/components/prices/TicketPrice';
import React from 'react';
import Link from 'next/link';
import type { IndexEventItem } from '@/components/index/types';
import {
  formatIndexEventDate,
  getArtistAccent,
  getVerifiedAvailabilityBadge,
  getCardMatchScoreLabel,
} from '@/components/index/formatters';
import { BillingName } from '@/components/index/BillingName';
import { SupportActsLine } from '@/components/index/SupportActsLine';
import { artistsBelowTitle, isFestivalKind } from '@/lib/events/lineup';
import { GenreBadge } from '@/components/index/GenreBadge';
import { MatchScore } from '@/components/index/MatchScore';
import { SaveHeartButton } from '@/components/index/SaveHeartButton';
import { useWatchlist } from '@/components/index/useWatchlist';
import { eventGenreList } from '@/lib/genres/catalog-genres';
import { EventImage } from '@/components/index/EventImage';

export interface DiscoverEventCardProps {
  event: IndexEventItem;
}

/**
 * Compact, image-forward card for horizontal Discover rows.
 * Image fallback hierarchy matches the Index EventCard: event image, then
 * artist image, then venue image, then a neutral accent graphic. No image is
 * ever invented.
 */
export function DiscoverEventCard({ event }: DiscoverEventCardProps) {
  const headlinerName = event.headlinerName || event.title;
  const { isSaved, toggleSave } = useWatchlist();
  const accent = getArtistAccent(headlinerName);
  const supportActs = artistsBelowTitle(event, headlinerName);

  const dateLabel = formatIndexEventDate(event);
  const [dayPart, timePart] = dateLabel.split(' · ');
  const badge = getVerifiedAvailabilityBadge(
    event.inventoryStatus,
    event.ticketRemainingPercent,
  );
  const matchLabel = getCardMatchScoreLabel(event.personalScore);
  const place = [event.venueName, event.city].filter(Boolean).join(' · ');

  return (
    <article
      data-testid="discover-event-card"
      className="group relative flex w-60 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white transition-all duration-200 hover:border-zinc-300 hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] sm:w-64"
    >
      <EventImage
        event={event}
        className="aspect-[4/3] w-full"
        width={480}
        height={360}
        graphicSize="lg"
        imgClassName="transition-transform duration-300 ease-out group-hover:scale-105"
      >
        <div
          className="absolute inset-x-0 bottom-0 h-1"
          style={{
            background: `linear-gradient(90deg, ${accent.primary} 0%, ${accent.secondary} 100%)`,
          }}
        />
        <span className="absolute left-2.5 top-2.5 rounded-md bg-white/95 px-2 py-1 text-[11px] font-semibold text-zinc-800 shadow-sm">
          {dayPart}
        </span>
        {badge && (
          <span
            className={`absolute bottom-3 left-2.5 rounded-md border px-2 py-0.5 text-[11px] ${badge.bg}`}
          >
            {badge.label}
          </span>
        )}
      </EventImage>
      {/* Above the stretched title link so it stays clickable. */}
      <div className="absolute right-2.5 top-2.5 z-10">
        <SaveHeartButton
          eventId={event.id}
          title={headlinerName}
          isSaved={isSaved(event.id)}
          onToggle={toggleSave}
          variant="overlay"
        />
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug tracking-tight text-zinc-900">
          {/* after:inset-0 stretches this link over the whole card; price entry sits above it */}
          <Link
            href={`/concerts/${event.id}`}
            className="focus-visible:outline-hidden after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-zinc-900"
          >
            <BillingName name={headlinerName} />
          </Link>
        </h3>
        <SupportActsLine
          acts={supportActs}
          prefix={isFestivalKind(event.eventKind) ? 'Featuring' : 'with'}
          className={`text-xs text-zinc-500 ${isFestivalKind(event.eventKind) ? 'line-clamp-2' : 'line-clamp-1'}`}
        />
        <GenreBadge
          genre={eventGenreList(event)}
          inferred={event.genresInferred}
          className="self-start"
        />
        <p className="line-clamp-1 text-xs text-zinc-500">
          {timePart ? `${timePart} · ` : ''}
          {place}
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <TicketPrice
            event={{ ...event, headlinerName }}
            className="text-xs font-semibold text-zinc-800"
          />
          {matchLabel && event.personalScore && (
            <MatchScore
              personalScore={event.personalScore}
              data-testid="card-match-score"
              className="relative z-10"
            />
          )}
        </div>
      </div>
    </article>
  );
}
