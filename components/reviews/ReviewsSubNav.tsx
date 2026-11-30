'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  {
    href: '/reviews',
    label: 'Reviews',
    match: (p: string) => !p.startsWith('/reviews/journal'),
  },
  {
    href: '/reviews/journal',
    label: 'My journal',
    match: (p: string) => p.startsWith('/reviews/journal'),
  },
];

/** Two top-level tabs for the reviews area: community Reviews, and the viewer's own journal. */
export function ReviewsSubNav() {
  const pathname = usePathname() ?? '/reviews';
  return (
    <nav
      aria-label="Reviews sections"
      className="inline-flex gap-1.5 rounded-full bg-zinc-200/70 p-1.5"
    >
      {TABS.map((tab) => {
        const active = tab.match(pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              active
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-700 hover:bg-white/70'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
