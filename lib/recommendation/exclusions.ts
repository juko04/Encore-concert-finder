/**
 * Factors the viewer has not set up (no home location, no ticket budget) are left out of the
 * match score and the remaining weights are scaled back up to 100. Data missing for a single
 * show is different: that factor stays in the score at the neutral 50.
 */

import { isValidCoordinate } from './factors/distance';
import { isValidBudget } from './factors/price';
import type { FactorExclusion, FactorScore, ScoringWeights } from './types';

export const EXCLUSION_EXPLANATIONS: Record<FactorExclusion, string> = {
  no_user_location: 'Set your city to score distance',
  no_user_budget: 'Set a ticket budget to score price',
};

export function findFactorExclusions(input: {
  userLat?: number | null;
  userLng?: number | null;
  budgets: Array<number | null | undefined>;
}): { distance?: FactorExclusion; price?: FactorExclusion } {
  return {
    distance: isValidCoordinate(input.userLat, input.userLng)
      ? undefined
      : 'no_user_location',
    price: input.budgets.some((b) => isValidBudget(b))
      ? undefined
      : 'no_user_budget',
  };
}

/**
 * Gives excluded factors no weight and scales the rest to a total of 100. If nothing with a
 * positive weight would remain, the original weights are returned and nothing is excluded.
 */
export function reweightWithoutExcluded(
  weights: ScoringWeights,
  excluded: { distance?: FactorExclusion; price?: FactorExclusion },
): { weights: ScoringWeights; applied: boolean } {
  if (!excluded.distance && !excluded.price) {
    return { weights, applied: false };
  }
  const distance = excluded.distance ? 0 : weights.distance;
  const price = excluded.price ? 0 : weights.price;
  const total = weights.artist + distance + price;
  if (!(total > 0)) return { weights, applied: false };
  return {
    weights: {
      artist: (weights.artist * 100) / total,
      distance: (distance * 100) / total,
      price: (price * 100) / total,
    },
    applied: true,
  };
}

/** The factor as shown when it is left out of the score. */
export function markExcluded(
  factor: FactorScore,
  exclusion: FactorExclusion,
): FactorScore {
  return {
    ...factor,
    score: 50,
    weight: 0,
    weightedContribution: 0,
    isAvailable: false,
    fieldStatus: 'neutral_missing',
    explanation: EXCLUSION_EXPLANATIONS[exclusion],
    exclusion,
  };
}
