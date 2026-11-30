import React from 'react';

/** Page-level notice: reviews are a demo preview with sample data only. */
export function DemoBanner() {
  return (
    <div
      role="note"
      data-testid="reviews-demo-banner"
      className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-900"
    >
      <strong className="font-bold">Demo preview.</strong> Reviews are not live
      yet. Everything on these pages is sample data written for the
      demonstration, not real member reviews, and nothing you enter is saved.
    </div>
  );
}

/** Small inline marker for sample content on live pages (e.g. the concert page). */
export function SampleDataTag({ className = '' }: { className?: string }) {
  return (
    <span
      data-testid="sample-data-tag"
      className={`inline-block rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900 ${className}`}
    >
      Sample data
    </span>
  );
}
