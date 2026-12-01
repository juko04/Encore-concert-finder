import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { SupabaseCatalogRepository } from '@/lib/repositories/catalog-repository';
import { annotateEventsForUser } from '@/lib/recommendation/artist-affinity-server';
import { MAX_EVENT_IDS_PER_REQUEST, isEventId } from '@/lib/discover/event-ids';

export const dynamic = 'force-dynamic';

/** Specific shows (for the Saved page): GET /api/catalog/events?ids=<uuid>,<uuid> */
export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('ids') ?? '';
  const ids = raw.split(',').filter(isEventId);
  if (ids.length > MAX_EVENT_IDS_PER_REQUEST) {
    return NextResponse.json(
      { error: `At most ${MAX_EVENT_IDS_PER_REQUEST} ids per request` },
      { status: 400 },
    );
  }
  if (ids.length === 0) return NextResponse.json({ events: [] });
  try {
    const supabase = await createClient();
    const catalogRepo = new SupabaseCatalogRepository(supabase);
    const [events, user] = await Promise.all([
      catalogRepo.getEventsByIds(ids),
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
    console.error('[api/catalog/events] Failed to load shows:', error);
    return NextResponse.json(
      { error: 'Could not load those shows' },
      { status: 500 },
    );
  }
}
