import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Reuse a page visited in the last 30 s (e.g. Discover <-> Search) instead of asking the
    // server again. Server actions that call revalidatePath and router.refresh() still clear it.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
