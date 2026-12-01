import { loadOwnPrices } from '@/lib/repositories/user-event-price-repository';
import { applyOwnPrices } from '@/lib/prices/own-price';
import React, { cache } from 'react';
import type { Metadata } from 'next';
import { FESTIVAL_BILL_MIN_ARTISTS, isFestivalKind } from '@/lib/events/lineup';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loadArtistAffinityResolver } from '@/lib/recommendation/artist-affinity-server';
import {
  annotateEventWithArtistAffinity,
  annotateEventsWithArtistAffinity,
} from '@/lib/recommendation/artist-affinity';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { SupabaseCatalogRepository } from '@/lib/repositories/catalog-repository';
import { scoreEventForUser } from '@/lib/recommendation/service';
import { resolveVenueLink } from '@/lib/events/venue-link';
import { isValidSpotifyArtistId } from '@/lib/spotify/embed';
import { getHomeLocation } from '@/lib/location/server';
import { deriveLocalDateFromInstant } from '@/lib/domain/value-objects';
import { isValidTimeZone } from '@/lib/discover/dates';
import { FALLBACK_TIMEZONE } from '@/lib/location/timezone';
import { ConcertDetailClient } from '@/components/index/ConcertDetailClient';
import { Header } from '@/components/index/Header';
import type {
  CanonicalEventDetail,
  CanonicalEventSummary,
} from '@/lib/domain/catalog';
import type { ScoredEvent } from '@/lib/recommendation/types';

export const dynamic = 'force-dynamic';

interface ConcertDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Looks the show up by id, then by slug (normalized name). Memoized per request so
 * `generateMetadata` and the page share one lookup.
 */
const loadConcertDetail = cache(
  async (id: string): Promise<CanonicalEventDetail | null> => {
    const supabase = await createClient();
    const catalogRepo = new SupabaseCatalogRepository(supabase);
    try {
      const byId = await catalogRepo.getEventById(id);
      if (byId) return byId;
    } catch {
      // Invalid UUID syntax or database error; fall through to slug lookup
    }
    try {
      const { data: slugMatch } = await supabase
        .from('events')
        .select('id')
        .eq('normalized_name', id.toLowerCase())
        .maybeSingle();
      if (slugMatch?.id) {
        return await catalogRepo.getEventById(slugMatch.id);
      }
    } catch {
      // Ignore fallback lookup errors
    }
    return null;
  },
);

/** Tab title and link preview: "Headliner · Venue · Fri, Dec 4". */
export async function generateMetadata({
  params,
}: ConcertDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const event = await loadConcertDetail(id);
  if (!event) return { title: 'Concert not found' };
  // Same rule as the page title (toIndexEventItem): billed headliner, else the first act on a
  // small bill, else the event name (festivals and festival-sized bills).
  const isFestival =
    isFestivalKind(event.eventKind) ||
    event.artists.length >= FESTIVAL_BILL_MIN_ARTISTS;
  const headliner = isFestival
    ? event.name
    : (event.artists.find((a) => a.billingPosition === 'headliner')?.name ??
      event.artists[0]?.name ??
      event.name);
  const date = formatMetadataDate(event.localStartDate);
  const venue = event.venue?.name;
  const title = [headliner, venue, date].filter(Boolean).join(' · ');
  const place = [venue, event.venue?.city ?? event.city]
    .filter(Boolean)
    .join(', ');
  const description = place
    ? `${event.name} at ${place}${date ? ` on ${date}` : ''}. Tickets and details on Encore.`
    : `${event.name}. Tickets and details on Encore.`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      ...(event.imageUrl ? { images: [{ url: event.imageUrl }] } : {}),
    },
  };
}

/** "Fri, Dec 4" from the venue-local calendar date (YYYY-MM-DD); never shifted through UTC. */
function formatMetadataDate(localDate: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate ?? '');
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export default async function ConcertDetailPage({
  params,
}: ConcertDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const catalogRepo = new SupabaseCatalogRepository(supabase);
  // Started now so the sign-in check overlaps the event lookup.
  const userPromise = getAuthenticatedUser();

  const eventDetail = await loadConcertDetail(id);

  if (!eventDetail) {
    notFound();
  }

  const primaryTicket =
    eventDetail.ticketLinks.find((tl) => tl.inventoryStatus) ||
    eventDetail.ticketLinks[0];
  const inventoryStatus = primaryTicket?.inventoryStatus ?? 'unknown';

  // Verified Spotify id for the headliner (catalog external ids only; never guessed from names),
  // used for the short "Listen" embed on the event page.
  const headlinerArtist =
    eventDetail.artists.find((a) => a.billingPosition === 'headliner') ??
    eventDetail.artists[0];
  const loadHeadlinerSpotifyId = async (): Promise<string | null> => {
    // The event detail already carries the Spotify id when the catalog has one.
    if (
      !headlinerArtist ||
      headlinerArtist.spotifyArtistId ||
      typeof catalogRepo.findArtistExternalIds !== 'function'
    ) {
      return null;
    }
    try {
      const ids = await catalogRepo.findArtistExternalIds(headlinerArtist.id);
      return (
        ids.find(
          (e) =>
            e.provider === 'spotify' && isValidSpotifyArtistId(e.externalId),
        )?.externalId ?? null
      );
    } catch {
      return null;
    }
  };
  const headlinerSpotifyIdPromise = loadHeadlinerSpotifyId();

  const loadFestivalDays = async (eventId: string) => {
    try {
      return await catalogRepo.listFestivalDays(eventId);
    } catch {
      return [];
    }
  };
  const festivalDaysPromise = loadFestivalDays(eventDetail.id);

  const venueTimeZone = eventDetail.timezone;
  const loadVenueEvents = async (
    venueId: string | null | undefined,
  ): Promise<CanonicalEventSummary[]> => {
    if (!venueId) return [];
    try {
      // "Today" is the venue's local date; without a start date the past-show filter does nothing.
      const nowIso = new Date().toISOString();
      return await catalogRepo.listEvents({
        venueId,
        limit: 5,
        fromDate: deriveLocalDateFromInstant(
          nowIso,
          venueTimeZone && isValidTimeZone(venueTimeZone)
            ? venueTimeZone
            : FALLBACK_TIMEZONE,
        ),
        excludePastShowtimes: true,
        collapseFestivalDays: true,
        referenceNowIso: nowIso,
        status: ['scheduled', 'rescheduled'],
        sortBy: 'date_asc',
      });
    } catch {
      return []; // Related events are optional.
    }
  };
  const venueEventsPromise = loadVenueEvents(eventDetail.venueId);

  const headlinerSpotifyId = await headlinerSpotifyIdPromise;

  const summary: CanonicalEventSummary = {
    id: eventDetail.id,
    title: eventDetail.name,
    venueName: eventDetail.venue?.name || 'Venue TBA',
    venueId: eventDetail.venueId,
    city: eventDetail.venue?.city || eventDetail.city || undefined,
    region: eventDetail.venue?.region || eventDetail.region || undefined,
    // Venue coordinates first (same resolution as the list cards), then the event row.
    lat:
      eventDetail.venue?.lat != null
        ? eventDetail.venue.lat
        : eventDetail.lat != null
          ? Number(eventDetail.lat)
          : null,
    lng:
      eventDetail.venue?.lng != null
        ? eventDetail.venue.lng
        : eventDetail.lng != null
          ? Number(eventDetail.lng)
          : null,
    localStartDate: eventDetail.localStartDate,
    festivalGroupEndDate: eventDetail.festivalGroupEndDate ?? null,
    startsAt: eventDetail.startsAt,
    timezone: eventDetail.timezone,
    startTimePrecision: eventDetail.startTimePrecision,
    status: eventDetail.status,
    eventKind: eventDetail.eventKind,
    artists: eventDetail.artists.map((a) => ({
      id: a.id,
      name: a.name,
      billingPosition: a.billingPosition,
      imageUrl: a.imageUrl ?? null,
      spotifyArtistId:
        a.spotifyArtistId ??
        (headlinerArtist && a.id === headlinerArtist.id
          ? headlinerSpotifyId
          : null),
    })),
    imageUrl: eventDetail.imageUrl ?? null,
    venue: eventDetail.venue
      ? {
          id: eventDetail.venue.id,
          name: eventDetail.venue.name,
          normalizedName: eventDetail.venue.normalizedName ?? '',
          city: eventDetail.venue.city,
          region: eventDetail.venue.region ?? null,
          imageUrl: eventDetail.venue.imageUrl ?? null,
          lat: eventDetail.venue.lat ?? null,
          lng: eventDetail.venue.lng ?? null,
        }
      : null,
    ticketUrl:
      eventDetail.primaryTicketUrl ||
      eventDetail.ticketLinks[0]?.url ||
      eventDetail.officialUrl,
    minPrice: primaryTicket?.minPrice ?? null,
    maxPrice: primaryTicket?.maxPrice ?? null,
    currency: primaryTicket?.currency ?? 'USD',
    inventoryStatus,
    sourceName: eventDetail.sources[0]?.sourceId
      ? 'Official Venue Calendar'
      : undefined,
  };

  const user = await userPromise;
  const [home, ownPrices] = await Promise.all([
    getHomeLocation(user?.id).catch(() => null),
    loadOwnPrices(user?.id, supabase),
  ]);
  const [pricedSummary] = applyOwnPrices([summary], ownPrices);
  let displayEvent: CanonicalEventSummary | ScoredEvent = pricedSummary;
  let affinityResolver: Awaited<
    ReturnType<typeof loadArtistAffinityResolver>
  > | null = null;

  if (user) {
    try {
      // Same scoring inputs as the home page / Discover: saved preferences, Spotify listening
      // (artists + genre taste), saved weights and the chosen home city.
      const [scored, resolver] = await Promise.all([
        scoreEventForUser({
          userId: user.id,
          event: pricedSummary,
          client: supabase,
          locationOverride: home ? { lat: home.lat, lng: home.lng } : undefined,
        }),
        loadArtistAffinityResolver(user.id, supabase, catalogRepo),
      ]);
      if (scored) {
        displayEvent = scored;
      }
      affinityResolver = resolver;
      displayEvent = annotateEventWithArtistAffinity(
        displayEvent,
        affinityResolver,
      );
    } catch (err) {
      console.error(
        '[ConcertDetailPage] Failed to score event against user profile:',
        err,
      );
    }
  }

  const [festivalDays, venueEvents] = await Promise.all([
    festivalDaysPromise,
    venueEventsPromise,
  ]);

  let relatedEvents: CanonicalEventSummary[] = venueEvents
    .filter((e) => e.id !== summary.id)
    .slice(0, 3);
  if (affinityResolver) {
    relatedEvents = annotateEventsWithArtistAffinity(
      relatedEvents,
      affinityResolver,
    );
  }

  relatedEvents = applyOwnPrices(relatedEvents, ownPrices);

  const venueLink = resolveVenueLink({
    venueName: eventDetail.venue?.name,
    city: eventDetail.venue?.city ?? eventDetail.city,
    region: eventDetail.venue?.region ?? eventDetail.region,
    officialUrl: eventDetail.officialUrl,
    venueWebsite: eventDetail.venue?.website,
    sourceUrls: eventDetail.sources.map((s) => s.sourceUrl),
  });

  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900">
      <Header isAuthenticated={Boolean(user)} userEmail={user?.email} />
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ConcertDetailClient
          event={displayEvent}
          relatedEvents={relatedEvents}
          festivalDays={festivalDays}
          homeLocation={home ? { lat: home.lat, lng: home.lng } : null}
          venueLink={venueLink}
        />
      </main>
    </div>
  );
}
