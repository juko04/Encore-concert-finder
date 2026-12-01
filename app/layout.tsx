import type { Metadata, Viewport } from 'next';
import './globals.css';
import { getAuthenticatedUser } from '@/lib/auth/session';
import { getHomeLocation } from '@/lib/location/server';
import { ViewerProvider } from '@/components/auth/ViewerContext';

/** Absolute base for link-preview URLs; omitted when the app URL is unset or invalid. */
function appUrl(): URL | undefined {
  try {
    const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
    return raw ? new URL(raw) : undefined;
  } catch {
    return undefined;
  }
}

const SITE_DESCRIPTION =
  'Find live music worth showing up for: upcoming concerts ranked by your taste, budget and distance.';

export const metadata: Metadata = {
  metadataBase: appUrl(),
  title: {
    default: 'Encore — Concert Finder',
    template: '%s · Encore',
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    siteName: 'Encore',
    title: 'Encore — Concert Finder',
    description: SITE_DESCRIPTION,
    images: [{ url: '/icon-512.png', width: 512, height: 512 }],
  },
  twitter: { card: 'summary' },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/favicon.ico',
    apple: '/icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#fafaf9',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getAuthenticatedUser();
  const home = await getHomeLocation(user?.id).catch(() => null);
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#fafaf9] font-sans text-zinc-900 antialiased selection:bg-indigo-500 selection:text-white">
        <ViewerProvider isAuthenticated={Boolean(user)} homeLabel={home?.label}>
          {children}
        </ViewerProvider>
      </body>
    </html>
  );
}
