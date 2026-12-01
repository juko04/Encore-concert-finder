import type { CanonicalEventSummary } from '@/lib/domain/catalog';
import type { ICatalogRepository } from '@/lib/repositories/interfaces';
import { getMonthGridRange } from '@/lib/utils/calendar-month';

/** Shows read per request; below the database's 1,000-row response cap. */
export const CALENDAR_PAGE_SIZE = 500;
/** Safety stop (5,000 shows in one month grid). */
const MAX_PAGES = 10;

/** Every show in one month's calendar grid, in date order (no overall 300-show cap). */
export async function loadCalendarMonthEvents(
  catalogRepo: ICatalogRepository,
  year: number,
  month: number,
): Promise<CanonicalEventSummary[]> {
  const range = getMonthGridRange(year, month);
  const events: CanonicalEventSummary[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const batch = await catalogRepo.listEvents({
      ...range,
      sortBy: 'date_asc',
      limit: CALENDAR_PAGE_SIZE,
      offset: page * CALENDAR_PAGE_SIZE,
    });
    events.push(...batch);
    if (batch.length < CALENDAR_PAGE_SIZE) break;
  }
  return events;
}
