import type { Metadata } from 'next';
import React from 'react';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { SupabaseCatalogRepository } from '@/lib/repositories/catalog-repository';
import { annotateEventsForUser } from '@/lib/recommendation/artist-affinity-server';
import { Header } from '@/components/index/Header';
import { CalendarClient } from '@/components/calendar/CalendarClient';
import { loadCalendarMonthEvents } from '@/lib/discover/calendar-events';
import { getViewerTimeZone } from '@/lib/location/server';
import { deriveLocalDateFromInstant } from '@/lib/domain/value-objects';
import { monthKey, parseMonthParam } from '@/lib/utils/calendar-month';
import type { CanonicalEventSummary } from '@/lib/domain/catalog';

export const metadata: Metadata = { title: 'Calendar' };

export const dynamic = 'force-dynamic';

interface CalendarPageProps {
  searchParams?: Promise<{ month?: string }>;
}

export default async function CalendarPage({
  searchParams,
}: CalendarPageProps) {
  const params = (await searchParams) ?? {};
  const user = await getAuthenticatedUser();
  const supabase = await createClient();
  const catalogRepo = new SupabaseCatalogRepository(supabase);

  // Open on ?month=, else the current month in the viewer's timezone. Other months are
  // loaded by the calendar as the viewer moves to them.
  let month = parseMonthParam(params.month);
  if (!month) {
    const today = deriveLocalDateFromInstant(
      new Date().toISOString(),
      await getViewerTimeZone(null),
    );
    month = parseMonthParam(today.slice(0, 7))!;
  }

  let events: CanonicalEventSummary[] = [];
  let loaded = false;
  try {
    events = await loadCalendarMonthEvents(
      catalogRepo,
      month.year,
      month.month,
    );
    loaded = true;
    events = await annotateEventsForUser(
      events,
      user?.id,
      supabase,
      catalogRepo,
    );
  } catch (err) {
    console.error('[CalendarPage] Error loading concerts for calendar:', err);
  }

  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900">
      <Header isAuthenticated={Boolean(user)} userEmail={user?.email} />
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <CalendarClient
          initialEvents={events}
          initialMonth={loaded ? monthKey(month.year, month.month) : null}
          isAuthenticated={Boolean(user)}
        />
      </main>
    </div>
  );
}
