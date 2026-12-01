import React from 'react';
import Link from 'next/link';
import type { IndexFactorDetail } from './types';
import { SetLocationButton } from '@/components/location/SetLocationButton';

/** Red (0) -> orange (50) -> green (100) stops used for every score color on the detail page. */
const COLOR_STOPS: ReadonlyArray<readonly [number, number, number]> = [
  [217, 58, 43],
  [242, 154, 31],
  [31, 157, 85],
];

const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

function rgbForScore(score: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(100, score));
  const t = clamped / 50;
  const i = t < 1 ? 0 : 1;
  const f = t < 1 ? t : t - 1;
  const from = COLOR_STOPS[i];
  const to = COLOR_STOPS[i + 1];
  return [
    lerp(from[0], to[0], f),
    lerp(from[1], to[1], f),
    lerp(from[2], to[2], f),
  ];
}

const toHex = (rgb: readonly number[]) =>
  `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`;

/** Full-strength color for a 0-100 score (bars, dots). */
export function scoreColor(score: number): string {
  return toHex(rgbForScore(score));
}

/** Light tile background for a 0-100 score (the full color mixed toward white). */
export function scoreTintColor(score: number, whiteMix = 0.72): string {
  const rgb = rgbForScore(score);
  return toHex(rgb.map((n) => lerp(n, 255, whiteMix)));
}

/** Short word for a 0-100 score, so the color is never the only signal. */
export function scoreVerdict(
  score: number,
): 'Strong' | 'Good' | 'Fair' | 'Low' {
  if (score >= 75) return 'Strong';
  if (score >= 55) return 'Good';
  if (score >= 35) return 'Fair';
  return 'Low';
}

/** "Artist Fit", "Distance Fit", "Price Fit". */
export function factorTitle(factorName: string): string {
  return `${factorName.charAt(0).toUpperCase()}${factorName.slice(1)} Fit`;
}

function formatPoints(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * Points a factor adds to the match %: the engine's weighted contribution when known,
 * otherwise score x weight% rounded like the engine. Null without a weight.
 */
export function factorPoints(factor: IndexFactorDetail): number | null {
  if (typeof factor.points === 'number' && Number.isFinite(factor.points)) {
    return factor.points;
  }
  if (typeof factor.weight !== 'number' || !Number.isFinite(factor.weight)) {
    return null;
  }
  return Math.round((factor.score * factor.weight) / 10) / 10;
}

interface ScoreTilesProps {
  factors: Record<string, IndexFactorDetail | undefined>;
  /** Overall match score (0-100); drives the dot on the legend bar. */
  overallScore?: number | null;
  /** Suppressed events (disliked artist) score 0 regardless of the factor sum. */
  isSuppressed?: boolean;
}

/**
 * Per-factor score tiles for the concert detail hero. The section grows to fill whatever vertical
 * space the hero gives it (the parent must be a flex column), so tile height follows the header.
 */
export function ScoreTiles({
  factors,
  overallScore,
  isSuppressed = false,
}: ScoreTilesProps) {
  const entries = Object.entries(factors).filter(
    (entry): entry is [string, IndexFactorDetail] => Boolean(entry[1]),
  );
  if (entries.length === 0) return null;

  const overall =
    typeof overallScore === 'number' && Number.isFinite(overallScore)
      ? Math.max(0, Math.min(100, overallScore))
      : null;
  // Left-out factors count for nothing (their weight moved to the others), so they are not
  // part of the sum.
  const counted = entries.filter(
    ([, factor]) => factor.missing?.kind !== 'left_out',
  );
  const countedPoints = counted.map(([, factor]) => factorPoints(factor));
  const showSum =
    overall !== null &&
    counted.length > 0 &&
    countedPoints.every((p): p is number => p !== null);
  const pointsTotal = countedPoints.reduce<number>(
    (sum, p) => sum + (p ?? 0),
    0,
  );
  // Re-weighted scores are rounded once at the end, so the shown points can be 0.1 off.
  const sumIsExact = overall !== null && Math.abs(pointsTotal - overall) < 0.05;

  return (
    <div
      data-testid="score-tiles"
      className="flex min-h-0 flex-1 flex-col gap-3.5 border-t border-zinc-100 pt-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-lg font-bold text-zinc-900">
          Why it&apos;s a match for you
        </h2>
        <div
          className="flex items-center gap-2 text-[11px] text-zinc-500"
          role="img"
          aria-label={
            overall !== null
              ? `Overall match ${overall} out of 100, on a scale from red (0) to green (100)`
              : 'Score scale from red (0) to green (100)'
          }
        >
          <span aria-hidden="true">0</span>
          <div
            className="relative h-2 w-36 rounded-full"
            style={{
              background: `linear-gradient(90deg, ${toHex(rgbForScore(0))}, ${toHex(rgbForScore(50))}, ${toHex(rgbForScore(100))})`,
            }}
          >
            {overall !== null && (
              <span
                data-testid="overall-score-dot"
                title={`Overall match: ${overall}`}
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-zinc-900 bg-white"
                style={{ left: `${overall}%` }}
              />
            )}
          </div>
          <span aria-hidden="true">100</span>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-3 sm:grid-rows-1">
        {entries.map(([factorName, factor]) =>
          factor.missing ? (
            <div
              key={factorName}
              data-testid={`score-tile-${factorName}`}
              className="flex min-h-0 flex-col justify-between gap-2 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-zinc-900">
                  {factorTitle(factorName)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-zinc-600">
                  {factor.missing.kind === 'left_out'
                    ? 'Not counted'
                    : 'Average'}
                </span>
              </div>
              <p className="text-[15px] font-semibold leading-snug text-zinc-700">
                {factor.missing.message}
              </p>
              {factor.missing.action === 'location' && <SetLocationButton />}
              {factor.missing.action === 'budget' && (
                <Link
                  href="/preferences"
                  className="self-start rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                >
                  Set budget
                </Link>
              )}
            </div>
          ) : (
            <div
              key={factorName}
              data-testid={`score-tile-${factorName}`}
              className="flex min-h-0 flex-col justify-between gap-2 rounded-2xl px-4 py-3.5"
              style={{ backgroundColor: scoreTintColor(factor.score) }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-zinc-900">
                  {factorTitle(factorName)}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-zinc-900">
                  {scoreVerdict(factor.score)}
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-5xl font-extrabold leading-none tracking-tight text-zinc-900">
                  {factor.score}
                </span>
                <span className="text-sm font-semibold text-zinc-700">
                  /100
                </span>
              </div>
              {factorPoints(factor) !== null && (
                <div
                  data-testid={`score-weight-${factorName}`}
                  className="text-xs font-semibold tabular-nums text-zinc-800"
                >
                  × {factor.weight}% weight ={' '}
                  {formatPoints(factorPoints(factor)!)} pts
                </div>
              )}
              <p className="text-[13px] leading-snug text-zinc-700">
                {factor.explanation}
              </p>
            </div>
          ),
        )}
      </div>

      {showSum && (
        <p
          data-testid="score-sum"
          className="text-xs tabular-nums text-zinc-600"
        >
          Each score is multiplied by its weight from your scoring settings:{' '}
          {countedPoints.map((p) => formatPoints(p as number)).join(' + ')}{' '}
          {isSuppressed || sumIsExact ? '=' : '≈'}{' '}
          <span className="font-bold text-zinc-900">
            {isSuppressed
              ? '0 (suppressed: disliked artist)'
              : `${formatPoints(overall ?? 0)}% match`}
          </span>
        </p>
      )}
    </div>
  );
}
