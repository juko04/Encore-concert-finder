import React from 'react';
import { spotifyArtistEmbedUrl } from '@/lib/spotify/embed';

interface SpotifyArtistEmbedProps {
  /** Verified Spotify artist id from the catalog. Renders nothing when missing or malformed. */
  spotifyArtistId?: string | null;
  artistName: string;
}

/**
 * Short listen to the headliner's popular songs, via Spotify's official embedded player.
 * Lazy-loaded so it never affects first paint; no fake player when there is no verified id.
 *
 * The player stretches to fill its parent's height (the parent is a flex column), so on the
 * concert page it lines up with the Editorial Decision Guide beside it. The "Listen" heading and
 * the attribution line stay available to screen readers rather than taking up visible height.
 */
export function SpotifyArtistEmbed({
  spotifyArtistId,
  artistName,
}: SpotifyArtistEmbedProps) {
  const src = spotifyArtistId ? spotifyArtistEmbedUrl(spotifyArtistId) : null;
  if (!src) return null;

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      data-testid="spotify-artist-embed"
    >
      <h2 className="sr-only">Listen</h2>
      <iframe
        title={`Listen to ${artistName} on Spotify`}
        src={src}
        width="100%"
        height="352"
        loading="lazy"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        className="min-h-[152px] w-full flex-1 rounded-3xl border-0"
      />
      <p className="sr-only">
        Popular songs by {artistName}, played by Spotify.
      </p>
    </div>
  );
}
