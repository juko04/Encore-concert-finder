/**
 * Feature guard for the reviews DEMO preview.
 *
 * The reviews pages, concert-page review sections and the "Reviews" nav link show hand-written
 * SAMPLE data only (see ./data.ts). Reviews are not a live feature yet (firsthand reviews are a
 * post-demo item and their visibility model is still an open product decision), so:
 * - Local development turns the preview on by default (set NEXT_PUBLIC_ENABLE_REVIEWS_DEMO=false to hide it).
 * - Every other environment, including production builds, keeps it OFF unless
 *   NEXT_PUBLIC_ENABLE_REVIEWS_DEMO=true is set explicitly.
 * The flag is NEXT_PUBLIC_ so server routes and the client header agree on it.
 */
export interface ReviewsDemoGuardOptions {
  nodeEnv?: string;
  flag?: string;
}

export function isReviewsDemoEnabled(
  options: ReviewsDemoGuardOptions = {},
): boolean {
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV;
  const flag = options.flag ?? process.env.NEXT_PUBLIC_ENABLE_REVIEWS_DEMO;
  if (flag === 'true') return true;
  return nodeEnv === 'development' && flag !== 'false';
}
