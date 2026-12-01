import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { Header } from '@/components/index/Header';

export const metadata: Metadata = {
  title: 'Page not found',
};

/**
 * Branded 404 for unknown routes and any `notFound()` call (e.g. a concert id that no longer
 * exists), so visitors keep the header and a way back instead of Next's bare default page.
 */
export default async function NotFound() {
  const user = await getAuthenticatedUser();
  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900">
      <Header isAuthenticated={Boolean(user)} userEmail={user?.email} />
      <main className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-zinc-500">
          404
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-3 max-w-md text-sm text-zinc-600">
          The show may have been removed or the link may be out of date.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-700"
          >
            Back to concerts
          </Link>
          <Link
            href="/search"
            className="rounded-xl border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50"
          >
            Search all shows
          </Link>
        </div>
      </main>
    </div>
  );
}
