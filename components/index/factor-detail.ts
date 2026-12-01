import type { FactorScore } from '@/lib/recommendation/types';
import type { IndexFactorDetail } from './types';

/**
 * What a score tile shows. A factor with real data shows its number. One that is left out of
 * the score says what to set up; one with data missing for this show says it counted as
 * average, instead of presenting the neutral 50 as a rating.
 */
export function toFactorDetail(factor: FactorScore): IndexFactorDetail {
  const base = {
    score: factor.score,
    weight: factor.weight,
    points: factor.weightedContribution,
    explanation: factor.explanation,
  };
  if (factor.exclusion) {
    return {
      ...base,
      missing: {
        kind: 'left_out',
        message: factor.explanation,
        action: factor.exclusion === 'no_user_location' ? 'location' : 'budget',
      },
    };
  }
  // The artist factor's neutral score is a real "no connection yet" result, not missing data.
  if (factor.isAvailable !== false || factor.factor === 'artist') return base;
  return {
    ...base,
    missing: { kind: 'average', message: averageMessage(factor) },
  };
}

function averageMessage(factor: FactorScore): string {
  const diagnostics = factor.diagnostics ?? {};
  if (factor.factor === 'distance') {
    return 'Venue location unknown, counted as average';
  }
  if (diagnostics.contradictoryPricing) {
    return 'Conflicting price information, counted as average';
  }
  if (diagnostics.reason === 'no_profile_budget') {
    return 'No budget set for this kind of show, counted as average';
  }
  if (diagnostics.reason === 'unsupported_currency_conversion') {
    return `Price is in ${String(diagnostics.currency)}, counted as average`;
  }
  return 'No price listed, counted as average';
}
