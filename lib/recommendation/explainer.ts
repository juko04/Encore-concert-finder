/**
 * Recommendation Explainer
 * Generates transparent, human-readable rationales for why an event is recommended.
 * Separates end-user explanations from developer diagnostics.
 *
 * Invariant: Never claims uncalibrated probability or statistical certainty.
 */

import { formatOwnPrice } from '@/lib/prices/own-price';
import { describeGenreMatch } from './genre';
import type { FactorScore, GenreMatchInfo, MatchedArtistInfo } from './types';

export interface ExplainerInput {
  artistFactor: FactorScore;
  distanceFactor: FactorScore;
  priceFactor: FactorScore;
  genreMatch?: GenreMatchInfo;
  matchedArtist?: MatchedArtistInfo;
  isSuppressed: boolean;
  suppressionReason?: string;
  isExploratory: boolean;
}

/**
 * Builds a concise, informative multi-factor summary line for the user.
 */
export function buildRecommendationExplanation(input: ExplainerInput): string {
  if (input.isSuppressed && input.suppressionReason) {
    return input.suppressionReason;
  }

  const parts: string[] = [];

  // 1. Artist interest part
  if (input.matchedArtist) {
    if (input.matchedArtist.isSpotifyAffinity) {
      const rankStr = input.matchedArtist.spotifyRank
        ? ` (#${input.matchedArtist.spotifyRank})`
        : '';
      parts.push(
        `🎧 Spotify top artist${rankStr} (${input.matchedArtist.name})`,
      );
    } else if (input.matchedArtist.preferenceLevel === 'favorite') {
      parts.push(`★ Favorite artist (${input.matchedArtist.name})`);
    } else if (input.matchedArtist.preferenceLevel === 'like') {
      parts.push(`♥ Liked artist (${input.matchedArtist.name})`);
    } else if (input.matchedArtist.preferenceLevel === 'interested') {
      parts.push(`Interested (${input.matchedArtist.name})`);
    }
  } else if (input.genreMatch) {
    parts.push(describeGenreMatch(input.genreMatch));
  } else if (input.isExploratory) {
    parts.push('Unfamiliar artist (exploratory)');
  }

  // 2. Distance part (a factor left out of the score is not cited at all)
  if (input.distanceFactor.isAvailable) {
    const distMiles = input.distanceFactor.diagnostics?.distanceMiles as
      number | undefined;
    if (distMiles !== undefined && distMiles !== null) {
      const approx =
        input.distanceFactor.diagnostics?.locationPrecision ===
        'city_level_approximation';
      const miles = `${approx ? '~' : ''}${Math.round(distMiles)}`;
      const band = input.distanceFactor.diagnostics?.travelBand;
      if (band === 'within_radius') {
        parts.push(`Close to home (${miles} mi)`);
      } else if (band === 'just_outside') {
        parts.push(`Just outside your radius (${miles} mi)`);
      } else if (band === 'day_trip') {
        parts.push(`Day trip (${miles} mi)`);
      } else if (band === 'road_trip') {
        parts.push(`Road trip (${miles} mi)`);
      } else if (band === undefined && input.distanceFactor.score >= 70) {
        // Factor scores computed without travel bands (older diagnostics).
        parts.push(`Close to home (${miles} mi)`);
      } else {
        parts.push(`${miles} mi away`);
      }
    }
  } else if (!input.distanceFactor.exclusion) {
    parts.push('Location neutral');
  }

  // 3. Price part
  if (input.priceFactor.isAvailable) {
    const isFree = input.priceFactor.diagnostics?.isFree as boolean | undefined;
    const price = input.priceFactor.diagnostics?.price as number | undefined;

    if (isFree) {
      parts.push('Free event');
    } else if (price !== undefined && price !== null) {
      if (input.priceFactor.score >= 75) {
        parts.push(`Under budget (${formatOwnPrice(price)})`);
      } else if (input.priceFactor.score >= 40) {
        parts.push(`Tickets from ${formatOwnPrice(price)}`);
      } else {
        parts.push(`Above budget (${formatOwnPrice(price)})`);
      }
    }
  } else if (!input.priceFactor.exclusion) {
    parts.push('Price TBA');
  }

  return parts.join(' · ');
}
