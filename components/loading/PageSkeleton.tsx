import React from 'react';
import { Header } from '@/components/index/Header';

/**
 * Shown the moment a link is clicked, while the server is still building the page
 * (see the loading.tsx files). Placeholder blocks only: no data, so nothing is invented.
 */
export function PageSkeleton({
  variant = 'cards',
}: {
  variant?: 'cards' | 'detail';
}) {
  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900">
      <Header authPending />
      <main
        data-testid="page-loading"
        aria-busy="true"
        className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
      >
        <p role="status" className="sr-only">
          Loading…
        </p>
        <div
          aria-hidden="true"
          className="animate-pulse space-y-6 motion-reduce:animate-none"
        >
          {variant === 'detail' ? <DetailBlocks /> : <CardBlocks />}
        </div>
      </main>
    </div>
  );
}

const BLOCK = 'rounded-2xl bg-zinc-200/70';

function CardBlocks() {
  return (
    <>
      <div className={`${BLOCK} h-8 w-64`} />
      <div className={`${BLOCK} h-12 w-full`} />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${BLOCK} h-64`} />
        ))}
      </div>
    </>
  );
}

function DetailBlocks() {
  return (
    <>
      <div className={`${BLOCK} h-5 w-32`} />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className={`${BLOCK} h-96 md:col-span-2`} />
        <div className={`${BLOCK} h-96`} />
      </div>
      <div className={`${BLOCK} h-48 w-full`} />
    </>
  );
}
