import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type { User } from '@supabase/supabase-js';

/**
 * Retrieves the currently authenticated Supabase user on the server.
 * Uses `supabase.auth.getUser()` to cryptographically verify the JWT with Supabase Auth,
 * ensuring untrusted client session cookies cannot forge user identity.
 *
 * Memoized with React `cache()` for the duration of one server render, so the root layout,
 * the page and helpers such as `getHomeLocation` share one Supabase Auth round trip instead
 * of verifying the same session several times. The cache never outlives a request and is
 * never shared between users; outside a React server render it simply calls through.
 */
export const getAuthenticatedUser = cache(async (): Promise<User | null> => {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    return user;
  } catch {
    return null;
  }
});
