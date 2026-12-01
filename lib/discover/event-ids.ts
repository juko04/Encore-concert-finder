/** Shared by the Saved page and /api/catalog/events. */
export const MAX_EVENT_IDS_PER_REQUEST = 100;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a catalog event id; anything else in browser storage is ignored. */
export function isEventId(value: string): boolean {
  return UUID_PATTERN.test(value);
}
