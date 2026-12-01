'use client';

import { TicketPrice } from '@/components/prices/TicketPrice';
import { SupportActsLine } from '@/components/index/SupportActsLine';
import { artistsBelowTitle, isFestivalKind } from '@/lib/events/lineup';
import { sortArtistsByAffinity } from '@/lib/recommendation/artist-affinity';
import { GenreBadge } from './GenreBadge';
import { isReviewsDemoEnabled } from '@/lib/reviews-demo/guard';
import {
  ConcertReviewChips,
  ConcertReviewsDemoSection,
} from '@/components/reviews/ConcertReviewsDemo';
import { eventGenreList } from '@/lib/genres/catalog-genres';
import React, { useState, useMemo } from 'react';
import type { VenueLink } from '@/lib/events/venue-link';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GuestGate } from '@/components/auth/GuestGate';
import { useViewer } from '@/components/auth/ViewerContext';
import { MatchScore } from './MatchScore';
import type { IndexEventItem } from './types';
import { toIndexEventItem } from './types';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';
import type { ScoredEvent } from '@/lib/recommendation/types';
import {
  formatIndexEventDate,
  formatFestivalRange,
  formatIndexPrice,
  getVerifiedAvailabilityBadge,
  hasRealMatchScore,
} from './formatters';
import { eventDistanceDetails } from '@/lib/location/radius';
import { AudioPreviewPlayer } from './AudioPreviewPlayer';
import { SpotifyArtistEmbed } from './SpotifyArtistEmbed';
import { ScoreTiles } from './ScoreTiles';
import { BillingName } from './BillingName';
import {
  findBackToBackSets,
  isBackToBack,
  isSameBilling,
} from '@/lib/events/back-to-back';
import { SetLocationButton } from '@/components/location/SetLocationButton';
import { isValidSpotifyArtistId } from '@/lib/spotify/embed';
import { EventCard } from './EventCard';
import { EventImage } from './EventImage';
import { UndoToast } from './UndoToast';
import { DecisionGuide } from './DecisionGuide';
import { useWatchlist } from './useWatchlist';
import {
  ArrowLeftIcon,
  HeartIcon,
  BellIcon,
  CalendarIcon,
  MapPinIcon,
  TicketIcon,
  ArrowUpRightIcon,
  StarIcon,
  BanIcon,
} from './icons';

export interface ConcertDetailClientProps {
  event: CanonicalEventSummary | ScoredEvent | IndexEventItem;
  relatedEvents?: Array<CanonicalEventSummary | ScoredEvent | IndexEventItem>;
  /** Every day of this event's multi-day festival (empty when it is a single show). */
  festivalDays?: Array<{ id: string; name: string; localStartDate: string }>;
  /** Viewer's home coordinates (when configured); omit distance when null. */
  homeLocation?: { lat: number; lng: number } | null;
  /** Fallback destination for the ticket button when no ticket URL is known. */
  venueLink?: VenueLink | null;
  initialPreferences?: Array<{
    artistId: string;
    level: 'favorite' | 'like' | 'ignore';
  }>;
  onSetPreference?: (
    artistId: string,
    artistName: string,
    level: 'favorite' | 'like' | 'ignore',
  ) => void;
  onBack?: () => void;
  backHref?: string;
  /** Show the SAMPLE-data reviews preview. Defaults to the reviews demo feature flag. */
  reviewsDemo?: boolean;
}

export function ConcertDetailClient({
  event: rawEvent,
  relatedEvents: rawRelated = [],
  festivalDays = [],
  homeLocation = null,
  venueLink = null,
  initialPreferences = [],
  onSetPreference,
  onBack,
  backHref = '/',
  reviewsDemo = isReviewsDemoEnabled(),
}: ConcertDetailClientProps) {
  const event = useMemo(() => toIndexEventItem(rawEvent), [rawEvent]);
  const relatedEvents = useMemo(
    () => rawRelated.map(toIndexEventItem),
    [rawRelated],
  );

  const { isSaved, hasAlert, toggleSave, toggleAlert, undoStack, undo } =
    useWatchlist();

  const [preferences, setPreferences] = useState(initialPreferences);
  const router = useRouter();
  const { isAuthenticated } = useViewer();
  const knownPrice = formatIndexPrice(
    event.minPrice,
    event.maxPrice,
    event.currency,
    event.eventKind,
    null,
  );
  // "Get tickets · $25" when a price is listed; nothing when it is not.
  const ticketPriceSuffix =
    knownPrice !== 'Price TBA' && knownPrice !== 'Free'
      ? ` · ${knownPrice}`
      : '';

  const isPersonalized = hasRealMatchScore(event.personalScore);
  const score = event.personalScore?.score ?? 50;
  const isDisliked = Boolean(event.personalScore?.isDisliked);

  const statusBadge = getVerifiedAvailabilityBadge(
    event.inventoryStatus,
    event.ticketRemainingPercent,
  );
  const isSoldOut = event.inventoryStatus === 'sold_out';
  const isCancelled = event.inventoryStatus === 'cancelled';

  const headlinerName = event.headlinerName || event.title;
  const supportActs = artistsBelowTitle(event, headlinerName);

  const distanceDetails = homeLocation
    ? eventDistanceDetails(
        {
          lat: event.lat,
          lng: event.lng,
          city: event.city,
          region: event.region,
        },
        homeLocation,
      )
    : null;
  const distanceMiles =
    distanceDetails != null
      ? Math.round(distanceDetails.distanceMiles * 10) / 10
      : null;
  const isApproxDistance = distanceDetails?.precision === 'city_centroid';

  // Short names put the date/venue/price block beside the name; long names drop it below, with
  // the same fonts and item layout either way.
  const infoBeside = headlinerName.length <= 14;
  // A festival's player features the viewer's top artist on the bill, else the first listed.
  const isFestival = isFestivalKind(event.eventKind);
  const ranked = isFestival ? sortArtistsByAffinity(supportActs) : [];
  const headlinerArtist = isFestival
    ? (ranked.find((a) => isValidSpotifyArtistId(a.spotifyArtistId)) ??
      ranked[0])
    : (event.artists.find((a) => a.name === headlinerName) ?? event.artists[0]);
  const hasListen =
    Boolean(event.spotifyPreviewTrack) ||
    isValidSpotifyArtistId(headlinerArtist?.spotifyArtistId);

  // Performers sharing a set are listed one by one; the player belongs to one of them.
  const backToBackSets = findBackToBackSets(
    event.title,
    event.artists.map((a) => a.name),
  );
  const listenName =
    (isFestival || isBackToBack(headlinerName)) && headlinerArtist
      ? headlinerArtist.name
      : headlinerName;

  const handlePreferenceChange = (
    artistId: string,
    artistName: string,
    level: 'favorite' | 'like' | 'ignore',
  ) => {
    setPreferences((prev) => {
      const filtered = prev.filter((p) => p.artistId !== artistId);
      const existing = prev.find((p) => p.artistId === artistId);
      if (existing?.level === level) {
        return filtered; // Toggle off if clicked again
      }
      return [...filtered, { artistId, level }];
    });
    onSetPreference?.(artistId, artistName, level);
  };

  const mapSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${event.venueName || ''} ${event.city || ''} ${event.region || ''}`,
  )}`;

  return (
    <div className="space-y-8 pb-16">
      {/* Top Breadcrumb Bar */}
      <div className="flex items-center justify-between">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
        ) : (
          <Link
            href={backHref}
            onClick={(e) => {
              // Return to wherever the visitor came from inside Encore (search with its filters,
              // a home row, the calendar). A direct visit or outside link falls back to href.
              if (
                typeof window !== 'undefined' &&
                window.history.length > 1 &&
                document.referrer.startsWith(window.location.origin)
              ) {
                e.preventDefault();
                router.back();
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
        )}

        <div className="flex items-center gap-2"></div>
      </div>

      {/* Hero Decision Header Card */}
      <section className="shadow-xs relative overflow-hidden rounded-3xl border border-zinc-200/90 bg-white p-6 sm:p-10">
        {/* Top Artwork Gradient Glow */}
        <div
          className="pointer-events-none absolute left-0 right-0 top-0 h-2"
          style={{
            background: `linear-gradient(90deg, ${event.posterColor} 0%, ${event.posterSecondaryColor} 100%)`,
          }}
        />

        <div className="flex flex-col gap-8 lg:flex-row">
          {/* Left: badges, name + quick facts, score tiles (tiles fill the leftover height) */}
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {statusBadge && (
                <span
                  className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${statusBadge.bg}`}
                >
                  {statusBadge.label}
                </span>
              )}

              <GenreBadge
                genre={eventGenreList(event)}
                inferred={event.genresInferred}
              />

              {isPersonalized && event.personalScore ? (
                <MatchScore personalScore={event.personalScore} size="md" />
              ) : null}

              {reviewsDemo && (
                <ConcertReviewChips
                  headlinerName={headlinerName}
                  venueName={event.venueName}
                />
              )}
            </div>

            <div
              data-testid="hero-header"
              data-info-layout={infoBeside ? 'beside' : 'below'}
              className={`flex flex-col gap-5 ${
                infoBeside ? 'lg:flex-row lg:items-center lg:gap-9' : ''
              }`}
            >
              {/* Artist & Title */}
              <div className="min-w-0">
                <h1
                  className={`font-extrabold tracking-tight text-zinc-900 ${
                    infoBeside
                      ? 'pb-1 text-5xl leading-none sm:text-6xl lg:text-7xl'
                      : 'text-3xl leading-tight sm:text-4xl lg:text-5xl'
                  }`}
                >
                  <BillingName name={headlinerName} />
                </h1>

                <SupportActsLine
                  acts={supportActs}
                  prefix={
                    isFestivalKind(event.eventKind) ? 'Featuring' : 'with'
                  }
                  className="mt-1 text-base font-medium text-zinc-600"
                />

                {event.title && !isSameBilling(event.title, headlinerName) && (
                  <p className="mt-1 text-sm italic text-zinc-500">
                    {event.title}
                  </p>
                )}
              </div>

              {/* Practical quick facts: beside a short name, in a row below a long one */}
              <div
                className={`flex flex-wrap gap-x-10 gap-y-3 ${
                  infoBeside
                    ? 'lg:flex-shrink-0 lg:flex-col lg:flex-nowrap'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <CalendarIcon className="h-6 w-6 shrink-0 text-zinc-900" />
                  <div>
                    <div className="text-[19px] font-bold leading-tight text-zinc-900">
                      {formatIndexEventDate(event)}
                    </div>
                    {event.timezone && (
                      <div className="text-[13px] text-zinc-500">
                        Timezone: {event.timezone}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <MapPinIcon className="h-6 w-6 shrink-0 text-zinc-900" />
                  <div>
                    <div className="text-[19px] font-bold leading-tight text-zinc-900">
                      {event.venueName || 'Venue TBA'}
                    </div>
                    <div className="text-[13px] text-zinc-500">
                      {event.city ? `${event.city}` : ''}
                      {event.region ? `, ${event.region}` : ''}
                      {distanceMiles !== null &&
                        ` (${isApproxDistance ? 'approx. ' : ''}${distanceMiles} mi)`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <TicketIcon className="h-6 w-6 shrink-0 text-zinc-900" />
                  <div>
                    <div className="leading-tight">
                      <TicketPrice
                        event={{ ...event, headlinerName }}
                        className="text-[19px] font-extrabold tabular-nums text-zinc-900"
                        onSaved={() => router.refresh()}
                      />
                    </div>
                    {event.ageRestriction && (
                      <div className="text-[13px] text-zinc-500">
                        Age policy: {event.ageRestriction}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {event.personalScore?.factors ? (
              <ScoreTiles
                factors={event.personalScore.factors}
                overallScore={isPersonalized ? score : null}
                isSuppressed={isDisliked}
              />
            ) : (
              !isAuthenticated && (
                <div
                  data-testid="guest-match-prompt"
                  className="mt-8 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-5"
                >
                  <p className="text-sm font-semibold text-zinc-900">
                    How well does this show fit you?
                  </p>
                  <p className="mt-1 text-sm text-zinc-600">
                    Sign in to see a match score based on the artists you like,
                    your budget and how far you&apos;d travel.
                  </p>
                  <Link
                    href={`/login?redirectTo=${encodeURIComponent(`/concerts/${event.id}`)}`}
                    className="mt-3 inline-flex rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-700"
                  >
                    Sign in to see your match
                  </Link>
                </div>
              )
            )}
          </div>

          {/* Right: poster, ticket link, save, alert, then venue & logistics */}
          <div className="flex w-full shrink-0 flex-col gap-2.5 lg:w-[340px]">
            <EventImage
              event={event}
              className="aspect-[4/3] w-full rounded-xl"
              width={576}
              height={432}
              graphicSize="lg"
              priority
            />
            {event.ticketUrl && !isCancelled ? (
              <a
                href={event.ticketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shadow-xs inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition-transform duration-150 ease-out hover:bg-zinc-800 active:scale-[0.97]"
              >
                <span>
                  {isSoldOut ? 'Ticket site' : 'Get tickets'}
                  {!isSoldOut && ticketPriceSuffix}
                </span>
                <ArrowUpRightIcon className="h-4 w-4" />
              </a>
            ) : isCancelled ? (
              <div className="rounded-xl border border-zinc-200 bg-zinc-100 p-3 text-center text-xs font-semibold text-zinc-500">
                Event Cancelled
              </div>
            ) : event.eventKind === 'free_event' ||
              (event.minPrice === 0 && event.maxPrice === 0) ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center text-xs font-semibold text-emerald-800">
                Free Admission · No Advance Ticket Required
              </div>
            ) : venueLink ? (
              <div className="space-y-1">
                <a
                  href={venueLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="venue-link-button"
                  className="shadow-xs inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition-transform duration-150 ease-out hover:bg-zinc-800 active:scale-[0.97]"
                >
                  <span>
                    {venueLink.kind === 'venue_search'
                      ? 'Find Venue Website'
                      : 'Tickets on Venue Site'}
                  </span>
                  <ArrowUpRightIcon className="h-4 w-4" />
                </a>
                <p className="text-center text-[11px] text-zinc-500">
                  {venueLink.kind === 'event_page'
                    ? `Opens this show on ${linkHost(venueLink.url)}`
                    : venueLink.kind === 'venue_website'
                      ? `Opens ${linkHost(venueLink.url)}`
                      : 'No ticket link or venue website on file'}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-center text-xs font-semibold text-zinc-600">
                Ticket Link Unavailable · Check Venue Door
              </div>
            )}

            <GuestGate
              message="Sign in to save this show to your watchlist"
              className="w-full"
            >
              <button
                type="button"
                onClick={() => toggleSave(event.id, headlinerName)}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all duration-150 ease-out active:scale-[0.97] ${
                  isSaved(event.id)
                    ? 'shadow-2xs border-rose-200 bg-rose-50 text-rose-700'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                <HeartIcon className="h-4 w-4" filled={isSaved(event.id)} />
                <span>
                  {isSaved(event.id)
                    ? 'Saved to Watchlist'
                    : 'Add to Watchlist'}
                </span>
              </button>
            </GuestGate>

            <GuestGate
              message="Sign in to get alerts when tickets change"
              className="w-full"
            >
              <button
                type="button"
                onClick={() => toggleAlert(event.id, headlinerName)}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all duration-150 ease-out active:scale-[0.97] ${
                  hasAlert(event.id)
                    ? 'shadow-2xs border-violet-200 bg-violet-50 text-violet-700'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                <BellIcon className="h-4 w-4" filled={hasAlert(event.id)} />
                <span>
                  {hasAlert(event.id)
                    ? 'Ticket Alerts Active'
                    : 'Enable Ticket Alerts'}
                </span>
              </button>
            </GuestGate>

            {event.presaleDate && (
              <div className="rounded-lg border border-violet-100 bg-violet-50/60 p-2.5 text-[11px] text-violet-800">
                <span className="font-semibold">Presale Window: </span>
                {new Date(event.presaleDate).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  timeZoneName: 'short',
                })}
              </div>
            )}

            {/* Venue & Logistics Profile */}
            <div
              data-testid="venue-logistics"
              className="mt-1 space-y-2.5 rounded-2xl border border-zinc-200/90 bg-white p-5 text-sm text-zinc-600"
            >
              <h2 className="text-lg font-bold text-zinc-900">
                Venue & Logistics
              </h2>

              <div>
                <span className="font-semibold text-zinc-800">Venue: </span>
                <span>{event.venueName || 'Venue TBA'}</span>
              </div>

              <div>
                <span className="font-semibold text-zinc-800">Location: </span>
                <span>
                  {event.city ? event.city : ''}
                  {event.region ? `, ${event.region}` : ''}
                </span>
              </div>

              {!homeLocation && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] text-zinc-500">
                    Set your location to see how far away this is.
                  </span>
                  <SetLocationButton />
                </div>
              )}

              <div className="pt-0.5">
                <a
                  href={mapSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-800 hover:text-zinc-900 hover:underline"
                >
                  <MapPinIcon className="h-4 w-4 text-zinc-500" />
                  <span>Open in Google Maps ↗</span>
                </a>
              </div>

              {event.vibeTags && event.vibeTags.length > 0 && (
                <div className="pt-1.5">
                  <span className="font-semibold text-zinc-800">
                    Vibe & Atmosphere:{' '}
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {event.vibeTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Decision Guide + Listen: the player matches the guide's height */}
      <div
        className={`grid grid-cols-1 gap-6 ${
          hasListen ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''
        }`}
      >
        <DecisionGuide event={event} />

        {hasListen && (
          <div data-testid="listen-column" className="flex flex-col">
            {/* Audio: legacy track preview if supplied, otherwise a Spotify listen for the headliner */}
            {event.spotifyPreviewTrack ? (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Audio Sample
                </h2>
                <AudioPreviewPlayer
                  track={event.spotifyPreviewTrack}
                  artistName={listenName}
                  posterColor={event.posterColor}
                />
              </div>
            ) : (
              <SpotifyArtistEmbed
                spotifyArtistId={headlinerArtist?.spotifyArtistId}
                artistName={listenName}
              />
            )}
          </div>
        )}
      </div>

      <div className="space-y-6">
        {reviewsDemo && (
          <ConcertReviewsDemoSection
            headlinerName={headlinerName}
            venueName={event.venueName}
          />
        )}
        {festivalDays.length > 1 && (
          <div
            data-testid="festival-days"
            className="shadow-xs space-y-3 rounded-3xl border border-zinc-200/90 bg-white p-6"
          >
            <h2 className="text-base font-bold text-zinc-900">Festival days</h2>
            <ul className="flex flex-wrap gap-2">
              {(() => {
                const dateCounts = new Map<string, number>();
                for (const d of festivalDays) {
                  dateCounts.set(
                    d.localStartDate,
                    (dateCounts.get(d.localStartDate) ?? 0) + 1,
                  );
                }
                const seenByDate = new Map<string, number>();
                return festivalDays.map((d) => {
                  const label = formatFestivalRange(
                    d.localStartDate,
                    d.localStartDate,
                  );
                  const hasDuplicateDate =
                    (dateCounts.get(d.localStartDate) ?? 0) > 1;
                  const idx = (seenByDate.get(d.localStartDate) ?? 0) + 1;
                  seenByDate.set(d.localStartDate, idx);
                  return (
                    <li key={d.id}>
                      <Link
                        href={`/concerts/${d.id}`}
                        aria-current={d.id === event.id ? 'page' : undefined}
                        title={d.name}
                        className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold transition ${
                          d.id === event.id
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                        }`}
                      >
                        {hasDuplicateDate ? `${label} (${idx})` : label}
                      </Link>
                    </li>
                  );
                });
              })()}
            </ul>
          </div>
        )}

        {/* Lineup with Preference Modifiers */}
        <div className="shadow-xs space-y-4 rounded-3xl border border-zinc-200/90 bg-white p-6">
          <h2 className="text-base font-bold text-zinc-900">Lineup</h2>
          <p className="text-xs text-zinc-500">
            Tell Encore who you want to see. Favorite a headliner to rank their
            shows first; ignore one to hide their shows.
          </p>

          <div className="space-y-3 pt-2">
            {event.artists.map((artist) => {
              const artistId = artist.id || artist.name;
              const currentPref = preferences.find(
                (p) => p.artistId === artistId,
              );
              const partners = backToBackSets
                .find((set) => set.includes(artist.name))
                ?.filter((name) => name !== artist.name);
              return (
                <div
                  key={artistId}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-100 bg-zinc-50/60 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900">
                        {artist.name}
                      </span>
                      {(partners ||
                        artist.billingPosition === 'headliner' ||
                        artist.billingPosition === 'support') && (
                        <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                          {partners
                            ? 'B2B set'
                            : artist.billingPosition === 'headliner'
                              ? 'Headliner'
                              : 'Support'}
                        </span>
                      )}
                      {currentPref && (
                        <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                          {currentPref.level}
                        </span>
                      )}
                    </div>
                    {partners && (
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {`Playing back to back with ${partners.join(' and ')}`}
                      </p>
                    )}
                  </div>

                  {/* Quick Preference Buttons */}
                  <GuestGate message="Sign in to save your choice" align="end">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handlePreferenceChange(
                            artistId,
                            artist.name,
                            'favorite',
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                          currentPref?.level === 'favorite'
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <StarIcon
                          className="h-3 w-3"
                          filled={currentPref?.level === 'favorite'}
                        />
                        <span>Favorite</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handlePreferenceChange(artistId, artist.name, 'like')
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                          currentPref?.level === 'like'
                            ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <HeartIcon
                          className="h-3 w-3"
                          filled={currentPref?.level === 'like'}
                        />
                        <span>Like</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handlePreferenceChange(
                            artistId,
                            artist.name,
                            'ignore',
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                          currentPref?.level === 'ignore'
                            ? 'border-rose-300 bg-rose-50 text-rose-800'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <BanIcon className="h-3 w-3" />
                        <span>Ignore</span>
                      </button>
                    </div>
                  </GuestGate>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Related Concerts */}
      {relatedEvents.length > 0 && (
        <section className="space-y-4 border-t border-zinc-200 pt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-900">
              Similar Upcoming Concerts
            </h2>
            <Link
              href={backHref}
              className="text-xs font-semibold text-zinc-900 hover:underline"
            >
              Browse All →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {relatedEvents.slice(0, 3).map((rel) => (
              <EventCard
                key={rel.id}
                event={rel}
                isSaved={isSaved(rel.id)}
                hasAlert={hasAlert(rel.id)}
                onToggleSave={toggleSave}
                onToggleAlert={toggleAlert}
              />
            ))}
          </div>
        </section>
      )}

      {/* Undo Toast */}
      <UndoToast undoStack={undoStack} onUndo={undo} />
    </div>
  );
}

/** "velvetelklounge.com" from a full URL, for link captions. */
function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'the venue site';
  }
}
