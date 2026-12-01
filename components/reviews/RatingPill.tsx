import React from 'react';
import { scoreTintColor } from '@/components/index/ScoreTiles';

interface RatingPillProps {
  /** Rating on a 1-5 scale. */
  rating: number;
  className?: string;
  textClassName?: string;
}

/** A 1-5 rating shown on the same red -> orange -> green scale as the match scores. */
export function RatingPill({
  rating,
  className = '',
  textClassName = 'text-2xl',
}: RatingPillProps) {
  return (
    <span
      className={`inline-flex items-baseline gap-1 rounded-xl px-3 py-1.5 text-zinc-900 ${className}`}
      style={{ backgroundColor: scoreTintColor(rating * 20, 0.78) }}
      aria-label={`${rating.toFixed(1)} out of 5`}
    >
      <span className={`font-extrabold leading-none ${textClassName}`}>
        {rating.toFixed(1)}
      </span>
      <span className="text-xs text-zinc-700">/5</span>
    </span>
  );
}
