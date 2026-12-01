import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpotifyTopArtist } from '@/lib/domain/spotify';

const stored: { rows: SpotifyTopArtist[] } = { rows: [] };
const mockGetTopArtists = vi.fn();
const mockAfter = vi.hoisted(() => vi.fn());
vi.mock('next/server', () => ({ after: mockAfter }));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn().mockReturnValue({}),
}));
vi.mock('@/lib/repositories/spotify-connection-repository', () => ({
  SupabaseSpotifyConnectionRepository: vi.fn().mockImplementation(() => ({
    getConnectionTokens: vi.fn().mockResolvedValue({
      accessToken: 'a',
      refreshToken: 'r',
      tokenExpiresAt: new Date(Date.now() + 3_600_000),
      reauthorizationDeadline: new Date(Date.now() + 86_400_000),
    }),
    recordSync: vi.fn().mockResolvedValue(undefined),
  })),
}));
vi.mock('@/lib/repositories/spotify-affinity-repository', () => ({
  SupabaseSpotifyAffinityRepository: vi.fn().mockImplementation(() => ({
    getAffinities: async () => stored.rows,
    replaceAffinities: async (_u: string, a: SpotifyTopArtist[]) => {
      stored.rows = a;
      return a.length;
    },
  })),
}));
vi.mock('@/lib/sources/spotify/client', () => ({
  SpotifyApiClient: vi.fn().mockImplementation(() => ({
    getTopArtists: mockGetTopArtists,
  })),
}));
vi.mock('@/lib/env/server', () => ({
  getServerEnv: vi.fn().mockReturnValue({
    ENABLE_SPOTIFY_INTEGRATION: true,
    SPOTIFY_CLIENT_ID: 'id',
    SPOTIFY_CLIENT_SECRET: 'secret',
    SPOTIFY_REDIRECT_URI: 'http://127.0.0.1/cb',
    SPOTIFY_TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
  }),
}));
vi.mock('@/lib/sources/spotify/genre-enrichment', () => ({
  enrichSpotifyArtistGenres: vi.fn().mockResolvedValue(undefined),
}));

import {
  clearSpotifyAffinityCache,
  getActiveSpotifyTopArtistsForUser,
} from '@/lib/sources/spotify/affinity-service';

const USER = 'user-background-refresh';
const artist = (id: string): SpotifyTopArtist => ({
  id,
  name: id,
  rank: 1,
  imageUrl: null,
  spotifyUrl: `https://open.spotify.com/artist/${id}`,
  genres: [],
  popularity: 50,
  timeRange: 'short_term',
});

/** Holds every Spotify request open until released. */
function holdSpotify() {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  mockGetTopArtists.mockImplementation(async () => {
    await gate;
    return [artist('fresh')];
  });
  return release;
}

describe('getActiveSpotifyTopArtistsForUser: pages do not wait on Spotify', () => {
  beforeEach(() => {
    clearSpotifyAffinityCache();
    mockGetTopArtists.mockReset();
    mockAfter.mockReset();
    stored.rows = [];
  });

  it('returns the stored snapshot while Spotify is still answering, then the fresh list', async () => {
    stored.rows = [artist('stored')];
    const release = holdSpotify();

    const first = await getActiveSpotifyTopArtistsForUser(USER);
    expect(first.map((a) => a.id)).toEqual(['stored']);
    // The host is asked to keep running until the refresh finishes.
    expect(mockAfter).toHaveBeenCalledWith(expect.any(Promise));

    release();
    await vi.waitFor(async () => {
      const next = await getActiveSpotifyTopArtistsForUser(USER);
      expect(next.map((a) => a.id)).toEqual(['fresh']);
    });
  });

  it('shares one sync between concurrent callers when nothing is stored yet', async () => {
    const release = holdSpotify();
    const calls = Promise.all([
      getActiveSpotifyTopArtistsForUser(USER),
      getActiveSpotifyTopArtistsForUser(USER),
    ]);
    release();

    const [a, b] = await calls;
    expect(a.map((x) => x.id)).toEqual(['fresh']);
    expect(b).toEqual(a);
    // One request per listening window, not one set per caller.
    expect(mockGetTopArtists).toHaveBeenCalledTimes(3);
  });
});
