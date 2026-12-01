'use client';

import { BillingName } from '@/components/index/BillingName';
import { SupportActsLine } from '@/components/index/SupportActsLine';
import { artistsBelowTitle, isFestivalKind } from '@/lib/events/lineup';
import React from 'react';
import Link from 'next/link';
import type { IndexEventItem } from './types';
import {
  formatIndexEventDate,
  formatIndexPrice,
  getVerifiedAvailabilityBadge,
  hasRealMatchScore,
} from './formatters';
import { EventImage } from './EventImage';
import { GenreBadge } from './GenreBadge';
import { eventGenreList } from '@/lib/genres/catalog-genres';
import {
  HeartIcon,
  BellIcon,
  SparklesIcon,
  AlertCircleIcon,
  ArrowRightIcon,
} from './icons';

export interface EventListItemProps {
  event: IndexEventItem;
  isSaved?: boolean;
  hasAlert?: boolean;
  onToggleSave?: (id: string, title?: string) => void;
  onToggleAlert?: (id: string, title?: string) => void;
  href?: string;
}

export function EventListItem({
  event,
  isSaved = false,
  hasAlert = false,
  onToggleSave,
  onToggleAlert,
  href,
}: EventListItemProps) {
  const isPersonalized = hasRealMatchScore(event.personalScore);
  const score = event.personalScore?.score ?? 50;
  const isDisliked = Boolean(event.personalScore?.isDisliked);
  const isFavorite = Boolean(event.personalScore?.isFavorite);

  const headlinerName = event.headlinerName || event.title;

  const supportActs = artistsBelowTitle(event, headlinerName);

  const statusBadge = getVerifiedAvailabilityBadge(
    event.inventoryStatus,
    event.ticketRemainingPercent,
  );
  const detailUrl = href || `/concerts/${event.id}`;

  return (
    <div
      className={`group relative flex flex-col justify-between gap-3 border-b border-zinc-200/80 bg-white px-4 py-3.5 transition-colors hover:bg-zinc-50/80 sm:flex-row sm:items-center ${
        isDisliked ? 'bg-zinc-50 opacity-60' : ''
      }`}
    >
      {/* Left Column: Artwork Thumbnail / Dot + Name + Date + Venue */}
      <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
        <EventImage
          event={event}
          className="h-12 w-12 shrink-0 rounded-lg"
          width={96}
          height={96}
          graphicSize="sm"
          imgClassName="transition-transform duration-150 group-hover:scale-105"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {/* after:inset-0 stretches this link over the whole row; the buttons sit above it */}
            <Link
              href={detailUrl}
              className="focus-visible:outline-hidden truncate text-sm font-semibold text-zinc-900 after:absolute after:inset-0 hover:underline"
            >
              <BillingName name={headlinerName} />
            </Link>

            {/* Status Badge */}
            {statusBadge && (
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium tracking-wide ${statusBadge.bg}`}
              >
                {statusBadge.label}
              </span>
            )}

            {/* Personal Match Score */}
            {isPersonalized &&
              (isDisliked ? (
                <span className="inline-flex items-center gap-0.5 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                  <AlertCircleIcon className="h-2.5 w-2.5" />
                  <span>Suppressed</span>
                </span>
              ) : isFavorite ? (
                <span className="inline-flex items-center gap-0.5 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                  <SparklesIcon className="h-2.5 w-2.5 text-amber-600" />
                  <span>{score}% Match</span>
                </span>
              ) : (
                <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                  <span className="sr-only">Personalized match: </span>
                  {score}%
                </span>
              ))}
          </div>

          <SupportActsLine
            acts={supportActs}
            prefix={isFestivalKind(event.eventKind) ? 'Featuring' : 'with'}
            className="line-clamp-1 text-[11px] text-zinc-500"
          />

          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500">
            <span className="font-medium text-zinc-700">
              {formatIndexEventDate(event)}
            </span>
            <span>·</span>
            <span className="truncate">
              {event.venueName || 'Venue TBA'}
              {event.city ? ` (${event.city})` : ''}
            </span>
            <GenreBadge
              genre={eventGenreList(event)}
              inferred={event.genresInferred}
            />
          </div>
        </div>
      </div>

      {/* Right Column: Price + Action Buttons */}
      <div className="flex shrink-0 items-center justify-between gap-4 pl-12 sm:justify-end sm:pl-0">
        <div className="text-right">
          <div className="font-mono text-sm font-semibold tabular-nums text-zinc-900">
            {formatIndexPrice(
              event.minPrice,
              event.maxPrice,
              event.currency,
              event.eventKind,
              event.ticketUrl,
            )}
          </div>
          {event.ageRestriction &&
            event.ageRestriction.toLowerCase() !== 'all ages' && (
              <div className="font-mono text-[10px] text-zinc-500">
                {event.ageRestriction}
              </div>
            )}
        </div>

        {/* Action Buttons */}
        <div className="relative z-10 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleSave?.(event.id, headlinerName)}
            aria-label={
              isSaved
                ? `Remove ${headlinerName} from watchlist`
                : `Save ${headlinerName} to watchlist`
            }
            aria-pressed={isSaved}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-all duration-150 ease-out active:scale-[0.92] ${
              isSaved
                ? 'border-rose-200 bg-rose-50 text-rose-600'
                : 'border-transparent text-zinc-400 hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-700'
            }`}
          >
            <HeartIcon className="h-4 w-4" filled={isSaved} />
          </button>

          <button
            type="button"
            onClick={() => onToggleAlert?.(event.id, headlinerName)}
            aria-label={
              hasAlert
                ? `Disable alerts for ${headlinerName}`
                : `Enable ticket alerts for ${headlinerName}`
            }
            aria-pressed={hasAlert}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-all duration-150 ease-out active:scale-[0.92] ${
              hasAlert
                ? 'border-violet-200 bg-violet-50 text-violet-600'
                : 'border-transparent text-zinc-400 hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-700'
            }`}
          >
            <BellIcon className="h-4 w-4" filled={hasAlert} />
          </button>

          <Link
            href={detailUrl}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-transparent text-zinc-400 transition-colors hover:border-zinc-200 hover:bg-zinc-100 hover:text-zinc-700"
            aria-label={`View details for ${headlinerName}`}
          >
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
