import type { Metadata } from 'next';
import React from 'react';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { Header } from '@/components/index/Header';
import { SavedWatchlistClient } from '@/components/index/SavedWatchlistClient';

export const metadata: Metadata = { title: 'Saved shows' };

export const dynamic = 'force-dynamic';

export default async function SavedPage() {
  const user = await getAuthenticatedUser();

  // Saved ids live in the browser, so the list asks for exactly those shows.
  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900">
      <Header isAuthenticated={Boolean(user)} userEmail={user?.email} />
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <SavedWatchlistClient />
      </main>
    </div>
  );
}
