import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execSync } from 'child_process';
import crypto from 'node:crypto';
import { assertSafeDatabaseTarget } from '@/lib/supabase/destination-guard';
import {
  loadOwnPrices,
  SupabaseUserEventPriceRepository,
} from '@/lib/repositories/user-event-price-repository';

interface LocalCredentials {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

function resolveCredentials(): LocalCredentials | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && anonKey && serviceRoleKey) {
    return { url, anonKey, serviceRoleKey };
  }
  try {
    const parsed = JSON.parse(
      execSync('npx supabase status -o json', {
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    ) as { API_URL?: string; ANON_KEY?: string; SERVICE_ROLE_KEY?: string };
    if (parsed.API_URL && parsed.ANON_KEY && parsed.SERVICE_ROLE_KEY) {
      return {
        url: parsed.API_URL,
        anonKey: parsed.ANON_KEY,
        serviceRoleKey: parsed.SERVICE_ROLE_KEY,
      };
    }
  } catch {
    // Supabase CLI status not available
  }
  return null;
}

describe('Row Level Security (RLS) on public.user_event_prices', () => {
  const credentials = resolveCredentials();
  const eventId = crypto.randomUUID();
  const userIds: string[] = [];

  let admin: SupabaseClient;
  let anon: SupabaseClient;
  let clientA: SupabaseClient;
  let clientB: SupabaseClient;
  let userA = '';
  let userB = '';
  let ready = false;

  async function signedInUser(label: string) {
    const email = `test_price_${label}_${Date.now()}@encore.test`;
    const password = 'Password123!Safe';
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error(`Failed to create test user: ${error?.message}`);
    }
    userIds.push(data.user.id);
    const client = createClient(credentials!.url, credentials!.anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) throw new Error(signIn.error.message);
    return { id: data.user.id, client };
  }

  beforeAll(async () => {
    if (credentials) {
      assertSafeDatabaseTarget(
        credentials.url,
        false,
        'Ticket price integration test suite',
      );
      ready = await fetch(`${credentials.url}/auth/v1/health`, {
        headers: { apikey: credentials.anonKey },
      })
        .then((r) => r.ok)
        .catch(() => false);
    }
    if (!ready || !credentials) {
      if (process.env.CI) {
        throw new Error('Local Supabase stack is required in CI.');
      }
      return;
    }

    const options = {
      auth: { autoRefreshToken: false, persistSession: false },
    };
    admin = createClient(credentials.url, credentials.serviceRoleKey, options);
    anon = createClient(credentials.url, credentials.anonKey, options);
    ({ id: userA, client: clientA } = await signedInUser('a'));
    ({ id: userB, client: clientB } = await signedInUser('b'));

    const { error } = await admin.from('events').insert({
      id: eventId,
      name: 'Price Entry Test Show',
      normalized_name: `price entry test show ${eventId}`,
      timezone: 'America/Denver',
      local_start_date: '2027-03-01',
      start_time_precision: 'date_only',
    });
    if (error) throw new Error(`Failed to create test event: ${error.message}`);
  });

  afterAll(async () => {
    if (!ready) return;
    await admin.from('events').delete().eq('id', eventId);
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
  });

  it('lets a user save, change, read, and remove their own price', async () => {
    if (!ready) return;
    const repo = new SupabaseUserEventPriceRepository(clientA);

    await repo.save(userA, eventId, 45.5);
    await repo.save(userA, eventId, 60);
    expect((await repo.listForUser(userA)).get(eventId)).toBe(60);

    await repo.remove(userA, eventId);
    expect((await repo.listForUser(userA)).size).toBe(0);
  });

  it('hides one user’s price from another and blocks changes to it', async () => {
    if (!ready) return;
    await new SupabaseUserEventPriceRepository(clientA).save(
      userA,
      eventId,
      45,
    );

    const read = await clientB.from('user_event_prices').select('*');
    expect(read.error).toBeNull();
    expect(read.data).toEqual([]);
    expect((await loadOwnPrices(userB, clientB))?.byEventId.size).toBe(0);

    const updated = await clientB
      .from('user_event_prices')
      .update({ price: 1 })
      .eq('user_id', userA)
      .select();
    expect(updated.data).toEqual([]);

    const deleted = await clientB
      .from('user_event_prices')
      .delete()
      .eq('user_id', userA)
      .select();
    expect(deleted.data).toEqual([]);

    const forged = await clientB
      .from('user_event_prices')
      .insert({ user_id: userA, event_id: eventId, price: 1 });
    expect(forged.error?.code).toBe('42501');

    const mine = await new SupabaseUserEventPriceRepository(
      clientA,
    ).listForUser(userA);
    expect(mine.get(eventId)).toBe(45);
  });

  it('gives guests no access', async () => {
    if (!ready) return;
    const read = await anon.from('user_event_prices').select('*');
    expect(read.error?.code).toBe('42501');
    const write = await anon
      .from('user_event_prices')
      .insert({ user_id: userB, event_id: eventId, price: 10 });
    expect(write.error?.code).toBe('42501');
  });

  it('rejects prices of zero or above the limit', async () => {
    if (!ready) return;
    for (const price of [0, -5, 10000.01]) {
      const { error } = await clientB
        .from('user_event_prices')
        .insert({ user_id: userB, event_id: eventId, price });
      expect(error?.code).toBe('23514');
    }
  });

  it('removes a user’s prices when their account is deleted', async () => {
    if (!ready) return;
    const temp = await signedInUser('gone');
    await new SupabaseUserEventPriceRepository(temp.client).save(
      temp.id,
      eventId,
      30,
    );
    await admin.auth.admin.deleteUser(temp.id);
    userIds.splice(userIds.indexOf(temp.id), 1);

    const { data, error } = await admin
      .from('user_event_prices')
      .select('user_id')
      .eq('user_id', temp.id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});
