'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/index/Header';

/**
 * Branded error boundary for page renders that throw, with a retry. No error details are
 * shown to visitors; the digest is logged for matching against server logs.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[ErrorBoundary]', error.digest ?? error.message);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900">
      <Header authPending />
      <main className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Something went wrong
        </h1>
        <p className="mt-3 max-w-md text-sm text-zinc-600">
          This page didn&apos;t load. Try again, or head back to the concert
          list.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-700"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50"
          >
            Back to concerts
          </Link>
        </div>
      </main>
    </div>
  );
}
