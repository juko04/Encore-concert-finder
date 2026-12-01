#!/usr/bin/env node

/**
 * One-time cleanup: shows saved before back-to-back billing was understood have one artist
 * called "A b2b B". This links A and B to those shows instead.
 *
 * Preview (default, changes nothing):
 *   npx vite-node --config vitest.config.ts scripts/split-back-to-back-artists.ts
 * Apply:
 *   ... scripts/split-back-to-back-artists.ts --apply
 * A hosted database also needs ENCORE_PROD_PROJECT_REF and --allow-production-write.
 *
 * Safe to run again. The combined artist rows are kept (nothing else is deleted).
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { assertSafeDatabaseTarget } from '@/lib/supabase/destination-guard';
import { loadEnvLocal } from '@/lib/utils/load-env-local';
import { normalizeName } from '@/lib/domain/value-objects';
import {
  replaceCombinedLink,
  splitBackToBack,
  type LineupLink,
} from '@/lib/events/back-to-back';

interface ArtistRow {
  id: string;
  name: string;
}

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

async function findPerformer(
  client: SupabaseClient,
  name: string,
): Promise<ArtistRow[]> {
  return check(
    await client
      .from('artists')
      .select('id, name')
      .eq('normalized_name', normalizeName(name)),
  ) as ArtistRow[];
}

async function main(): Promise<void> {
  loadEnvLocal();
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required.');
  if (apply) {
    assertSafeDatabaseTarget(
      url,
      args.includes('--allow-production-write'),
      'split-back-to-back-artists',
    );
  }
  const client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const candidates = check(
    await client
      .from('artists')
      .select('id, name')
      .or('name.ilike.%b2b%,name.ilike.%b3b%')
      .order('name'),
  ) as ArtistRow[];

  let changed = 0;
  let skipped = 0;
  for (const combined of candidates) {
    const names = splitBackToBack(combined.name);
    if (names.length < 2) continue;

    const shows = check(
      await client
        .from('event_artists')
        .select('event_id, events(name, local_start_date)')
        .eq('artist_id', combined.id),
    ) as unknown as Array<{
      event_id: string;
      events: { name: string; local_start_date: string } | null;
    }>;
    if (shows.length === 0) continue;

    const matches = await Promise.all(
      names.map((n) => findPerformer(client, n)),
    );
    const ambiguous = names.filter((_, i) => matches[i].length > 1);
    console.log(`\n"${combined.name}" -> ${names.join(' + ')}`);
    for (const show of shows) {
      console.log(
        `  ${show.events?.local_start_date}  ${show.events?.name ?? show.event_id}`,
      );
    }
    if (ambiguous.length > 0) {
      console.log(
        `  SKIPPED: more than one artist is already named ${ambiguous.join(', ')}`,
      );
      skipped += 1;
      continue;
    }
    names.forEach((n, i) =>
      console.log(
        `  ${n}: ${matches[i][0] ? 'existing artist' : 'new artist'}`,
      ),
    );
    changed += shows.length;
    if (!apply) continue;

    const performerIds: string[] = [];
    for (let i = 0; i < names.length; i++) {
      let artist = matches[i][0];
      if (!artist) {
        artist = check(
          await client
            .from('artists')
            .insert({
              name: names[i],
              normalized_name: normalizeName(names[i]),
            })
            .select('id, name')
            .single(),
        ) as ArtistRow;
      }
      performerIds.push(artist.id);
    }

    for (const show of shows) {
      const rows = check(
        await client
          .from('event_artists')
          .select('artist_id, billing_position, sort_order')
          .eq('event_id', show.event_id),
      ) as Array<{
        artist_id: string;
        billing_position: string;
        sort_order: number;
      }>;
      const links: LineupLink[] = rows.map((r) => ({
        artistId: r.artist_id,
        billingPosition: r.billing_position,
        sortOrder: r.sort_order,
      }));
      // Add the performers first, remove the combined entry last: an interrupted run can
      // simply be repeated.
      check(
        await client.from('event_artists').upsert(
          replaceCombinedLink(links, combined.id, performerIds).map((l) => ({
            event_id: show.event_id,
            artist_id: l.artistId,
            billing_position: l.billingPosition,
            sort_order: l.sortOrder,
          })),
          { onConflict: 'event_id,artist_id' },
        ),
      );
      check(
        await client
          .from('event_artists')
          .delete()
          .eq('event_id', show.event_id)
          .eq('artist_id', combined.id),
      );
    }
  }

  console.log(
    `\n${apply ? 'Updated' : 'Would update'} ${changed} show listing(s); skipped ${skipped} billing(s).`,
  );
  if (!apply) console.log('Nothing was changed. Run again with --apply.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
