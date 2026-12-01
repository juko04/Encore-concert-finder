import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { SupabaseCatalogRepository } from '@/lib/repositories/catalog-repository';
import { annotateEventsForUser } from '@/lib/recommendation/artist-affinity-server';
import { loadCalendarMonthEvents } from '@/lib/discover/calendar-events';
import { parseMonthParam } from '@/lib/utils/calendar-month';

export const dynamic = 'force-dynamic';

/** Shows for one calendar month: GET /api/catalog/calendar?month=YYYY-MM */
export async function GET(request: Request) {
  const month = parseMonthParam(new URL(request.url).searchParams.get('month'));
  if (!month) {
    return NextResponse.json(
      { error: 'month must be YYYY-MM' },
      { status: 400 },
    );
  }
  try {
    const supabase = await createClient();
    const catalogRepo = new SupabaseCatalogRepository(supabase);
    const [events, user] = await Promise.all([
      loadCalendarMonthEvents(catalogRepo, month.year, month.month),
      getAuthenticatedUser().catch(() => null),
    ]);
    return NextResponse.json({
      events: await annotateEventsForUser(
        events,
        user?.id,
        supabase,
        catalogRepo,
      ),
    });
  } catch (error) {
    console.error('[api/catalog/calendar] Failed to load month:', error);
    return NextResponse.json(
      { error: 'Could not load shows for this month' },
      { status: 500 },
    );
  }
}
