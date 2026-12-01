/**
 * Phase 1 Catalog Domain Types
 * Canonical entities, value objects, relationships, DTOs, and transaction payload definitions.
 */

import type { PriceEntry } from '@/lib/prices/own-price';
import type { ArtistAffinity } from '@/lib/recommendation/artist-affinity';

export type EventKind =
  | 'concert'
  | 'club_show'
  | 'outdoor_show'
  | 'free_event'
  | 'music_series'
  | 'residency'
  | 'festival'
  | 'multi_day_festival';

export type EventStatus =
  'scheduled' | 'cancelled' | 'postponed' | 'rescheduled' | 'unknown';

export type StartTimePrecision = 'instant' | 'date_only';

export type BillingPosition =
  'headliner' | 'subheadliner' | 'mid_card' | 'support' | 'unknown';

export type PromoterRelationshipType =
  'promoter' | 'presenter' | 'producer' | 'unknown';

export type TicketInventoryStatus =
  'available' | 'low_inventory' | 'sold_out' | 'cancelled' | 'unknown';

export interface Artist {
  id: string;
  name: string;
  normalizedName: string;
  imageUrl?: string | null;
  /** Spotify artist-object genres (provenance: genres_source); empty/undefined when unknown. */
  genres?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ArtistExternalId {
  id?: string;
  artistId: string;
  provider: string;
  externalId: string;
  providerUrl?: string | null;
  createdAt?: string;
}

export interface ArtistAlias {
  id?: string;
  artistId: string;
  alias: string;
  normalizedAlias: string;
  createdAt?: string;
}

export interface Venue {
  id: string;
  name: string;
  normalizedName: string;
  city: string;
  region?: string | null;
  countryCode?: string | null;
  lat?: number | null;
  lng?: number | null;
  timezone?: string | null;
  website?: string | null;
  capacity?: number | null;
  imageUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface VenueAlias {
  id?: string;
  venueId: string;
  alias: string;
  normalizedAlias: string;
  createdAt?: string;
}

export interface Promoter {
  id: string;
  name: string;
  normalizedName: string;
  website?: string | null;
  calendarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Event {
  id: string;
  name: string;
  normalizedName: string;
  eventKind: EventKind;
  status: EventStatus;
  venueId: string | null;
  city?: string | null;
  region?: string | null;
  countryCode?: string | null;
  lat?: number | null;
  lng?: number | null;
  timezone: string;
  localStartDate: string;
  localEndDate?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  startTimePrecision: StartTimePrecision;
  doorsAt?: string | null;
  isMultiDay: boolean;
  officialUrl?: string | null;
  primaryTicketUrl?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  currency?: string | null;
  announcedAt?: string | null;
  genre?: string | null;
  genres?: string[];
  /** null/undefined = from the ingested source; 'inferred_title' etc. = derived (see lib/genres). */
  genresSource?: string | null;
  /** Last day of the festival run when this event is the first day of a multi-day group. */
  festivalGroupEndDate?: string | null;
  imageUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventArtist {
  id?: string;
  eventId: string;
  artistId: string;
  billingPosition: BillingPosition;
  sortOrder: number;
  artist?: Artist;
  createdAt?: string;
}

export interface EventPromoter {
  id?: string;
  eventId: string;
  promoterId: string;
  relationshipType: PromoterRelationshipType;
  promoter?: Promoter;
  createdAt?: string;
}

export interface EventTicketLink {
  id?: string;
  eventId: string;
  ticketProviderSourceId?: string | null;
  url: string;
  normalizedUrl: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  currency?: string | null;
  inventoryStatus?: TicketInventoryStatus;
  verifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventSourceRecord {
  id?: string;
  eventId: string;
  sourceId: string;
  candidateId?: string | null;
  rawIngestId?: string | null;
  sourceEventId?: string | null;
  sourceUrl: string;
  confidence: number;
  firstSeenAt?: string;
  lastSeenAt?: string;
  isCurrent?: boolean;
  sourceName?: string;
  sourceSlug?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventFieldEvidence {
  id?: string;
  eventId: string;
  fieldName: string;
  eventSourceId?: string | null;
  sourceId: string;
  rawIngestId?: string | null;
  candidateId?: string | null;
  observedValue: unknown;
  valueHash?: string;
  confidence: number;
  observedAt: string;
  parserVersion?: string;
  createdAt?: string;
}

export interface CandidateResolution {
  id?: string;
  eventCandidateId: string;
  eventId?: string | null;
  status: 'created' | 'matched' | 'needs_review' | 'rejected';
  matcherVersion: string;
  confidence: number;
  reasons: Record<string, unknown> | string[];
  resolvedAt: string;
  createdAt?: string;
}

export interface CanonicalEventSourceSummary {
  id: string;
  name: string;
  slug: string;
  sourceUrl?: string;
}

export interface CanonicalEventSummary {
  id: string;
  title: string;
  venueName: string;
  venueId?: string | null;
  venue?: Venue | null;
  city?: string;
  region?: string;
  lat?: number | null;
  lng?: number | null;
  localStartDate: string;
  startsAt?: string | null;
  timezone: string;
  startTimePrecision: StartTimePrecision;
  status: EventStatus;
  eventKind?: EventKind;
  artists: Array<{
    id?: string;
    name: string;
    billingPosition: BillingPosition;
    spotifyArtistId?: string | null;
    imageUrl?: string | null;
    genres?: string[];
    /** Present only for a signed-in user who likes this artist (see lib/recommendation/artist-affinity). */
    affinity?: ArtistAffinity;
  }>;
  imageUrl?: string | null;
  ticketUrl?: string | null;
  /** The show's page on the venue/promoter site (link target when there is no ticket URL). */
  officialUrl?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  currency?: string | null;
  sourceName?: string;
  sources?: CanonicalEventSourceSummary[];
  ticketLinks?: EventTicketLink[];
  inventoryStatus?: TicketInventoryStatus;
  genre?: string | null;
  genres?: string[];
  genresSource?: string | null;
  /** Set on the first day of a collapsed multi-day festival: the run's last local date. */
  festivalGroupEndDate?: string | null;
  /** Signed-in viewer's own price entry for a show with no listed price (lib/prices). */
  priceEntry?: PriceEntry;
}

export interface CanonicalEventDetail extends Event {
  artists: Array<{
    id: string;
    name: string;
    billingPosition: BillingPosition;
    spotifyArtistId?: string | null;
    imageUrl?: string | null;
  }>;
  venue: {
    id: string;
    name: string;
    normalizedName?: string;
    city: string;
    region?: string | null;
    imageUrl?: string | null;
    lat?: number | null;
    lng?: number | null;
    website?: string | null;
  } | null;
  ticketLinks: EventTicketLink[];
  promoters: Array<{
    id: string;
    name: string;
    relationshipType: PromoterRelationshipType;
  }>;
  sources: Array<{ sourceId: string; sourceUrl: string; confidence: number }>;
  fieldEvidence?: EventFieldEvidence[];
}

/**
 * Payload passed to atomic applyCanonicalization operation.
 * All operations execute within a single database transaction.
 */
export interface CanonicalizationPayload {
  venueToCreate?: {
    id?: string;
    name: string;
    normalized_name: string;
    city: string;
    region?: string | null;
    country_code?: string | null;
    timezone?: string | null;
    website?: string | null;
    image_url?: string | null;
  } | null;
  event?: {
    id?: string;
    name?: string;
    normalized_name?: string;
    event_kind?: EventKind;
    status?: EventStatus;
    venue_id?: string | null;
    city?: string | null;
    region?: string | null;
    country_code?: string | null;
    timezone?: string;
    local_start_date?: string;
    local_end_date?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    start_time_precision?: StartTimePrecision;
    doors_at?: string | null;
    is_multi_day?: boolean;
    official_url?: string | null;
    primary_ticket_url?: string | null;
    /** Fill-if-empty: never overwrites an existing non-null events.image_url. */
    image_url?: string | null;
    /** Fill-if-empty image for the event's venue (venues.image_url). */
    venue_image_url?: string | null;
    /** Source-assigned primary genre / genre list (e.g. Ticketmaster classification). */
    genre?: string | null;
    genres?: string[];
  } | null;
  artists?: Array<{
    artist_id?: string;
    name?: string;
    normalized_name?: string;
    /** Fill-if-empty: never overwrites an existing non-null artists.image_url. */
    image_url?: string | null;
    billing_position?: BillingPosition;
    sort_order?: number;
    external_ids?: Array<{
      provider: string;
      external_id: string;
      provider_url?: string | null;
    }>;
  }>;
  ticketLinks?: Array<{
    ticket_provider_source_id?: string | null;
    url: string;
    normalized_url: string;
    min_price?: number | null;
    max_price?: number | null;
    currency?: string | null;
    inventory_status?: TicketInventoryStatus;
    verified_at?: string | null;
  }>;
  source?: {
    source_id: string;
    candidate_id?: string | null;
    raw_ingest_id?: string | null;
    source_event_id?: string | null;
    source_url: string;
    confidence?: number;
    source_name?: string;
    source_slug?: string;
  } | null;
  evidence?: Array<{
    field_name: string;
    source_id: string;
    raw_ingest_id?: string | null;
    candidate_id?: string | null;
    observed_value: unknown;
    value_hash?: string;
    confidence?: number;
    observed_at?: string;
    parser_version?: string;
  }>;
  resolution?: {
    event_candidate_id: string;
    status: CandidateResolution['status'];
    matcher_version?: string;
    confidence: number;
    reasons: Record<string, unknown> | string[];
  } | null;
}
