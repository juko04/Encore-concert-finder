/**
 * "A b2b B" (back to back) is two DJs sharing one set: two performers, one billing. Only the
 * "b2b" / "b3b" marker splits a name. "&", "x" and "and" are left alone because they are very
 * often part of a single act's name.
 */

const MARKER = /\s+b[23]b\s+/i;

/** The performers in a billing name; `[name]` when it is not a back-to-back billing. */
export function splitBackToBack(name: string): string[] {
  const parts = name.split(MARKER).map((p) => p.trim());
  if (parts.length < 2 || parts.some((p) => !p)) return [name];
  return parts;
}

export function isBackToBack(name: string): boolean {
  return splitBackToBack(name).length > 1;
}

interface Performer {
  name: string;
}

/**
 * Replaces each back-to-back entry with one entry per performer, in order, dropping repeats.
 * `split` builds the entry for one performer of a combined billing. A lineup without any
 * back-to-back entry is returned unchanged.
 */
export function expandBackToBack<T extends Performer>(
  lineup: T[],
  split: (combined: T, name: string) => T,
): T[] {
  if (!lineup.some((a) => isBackToBack(a.name))) return lineup;
  const seen = new Set<string>();
  return lineup
    .flatMap((a) => {
      const names = splitBackToBack(a.name);
      return names.length > 1 ? names.map((n) => split(a, n)) : [a];
    })
    .filter((a) => {
      const key = a.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * The back-to-back sets named in an event title, limited to artists on the lineup: for
 * "A b2b B w/ C" with artists A, B and C this is [["A", "B"]], in title order.
 */
export function findBackToBackSets(
  title: string,
  artistNames: string[],
): string[][] {
  const haystack = title.toLowerCase();
  // Whole-word occurrences only, so a short name is not found inside another word.
  const found = artistNames
    .flatMap((name) => {
      if (!name) return [];
      const escaped = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const whole = new RegExp(
        `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,
        'gu',
      );
      return Array.from(haystack.matchAll(whole), (m) => ({
        name,
        start: m.index,
      }));
    })
    .sort((a, b) => a.start - b.start);

  const sets: string[][] = [];
  let current: string[] = [];
  for (let i = 0; i + 1 < found.length; i++) {
    const end = found[i].start + found[i].name.length;
    const between = haystack.slice(end, found[i + 1].start);
    if (/^\s+b[23]b\s+$/.test(between)) {
      if (current.length === 0) current = [found[i].name];
      current.push(found[i + 1].name);
    } else if (current.length > 0) {
      sets.push(current);
      current = [];
    }
  }
  if (current.length > 0) sets.push(current);
  return sets;
}

export interface LineupLink {
  artistId: string;
  billingPosition: string;
  sortOrder: number;
}

/**
 * An event's lineup with one combined back-to-back artist replaced by its performers, keeping
 * the combined entry's billing and place. Performers already on the lineup are not repeated.
 */
export function replaceCombinedLink(
  links: LineupLink[],
  combinedArtistId: string,
  performerIds: string[],
): LineupLink[] {
  const ordered = [...links].sort((a, b) => a.sortOrder - b.sortOrder);
  const combined = ordered.find((l) => l.artistId === combinedArtistId);
  if (!combined) return ordered;
  const performers = new Set(performerIds);
  return ordered
    .flatMap((link) => {
      if (link.artistId === combinedArtistId) {
        return performerIds.map((artistId) => ({
          artistId,
          billingPosition: combined.billingPosition,
          sortOrder: 0,
        }));
      }
      return performers.has(link.artistId) ? [] : [link];
    })
    .map((link, index) => ({ ...link, sortOrder: index + 1 }));
}

/** True when a title says nothing beyond the billing name (ignoring letter case). */
export function isSameBilling(title: string, billingName: string): boolean {
  return (
    title === billingName ||
    (isBackToBack(billingName) &&
      title.toLowerCase() === billingName.toLowerCase())
  );
}
