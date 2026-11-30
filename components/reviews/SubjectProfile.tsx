import React from 'react';
import Link from 'next/link';
import type { DemoSubject } from '@/lib/reviews-demo/data';
import { scoreColor } from '@/components/index/ScoreTiles';
import { RatingPill } from './RatingPill';
import { SampleDataTag } from './DemoBanner';

/** Venue or artist profile: score, category breakdown, tips and member reviews (sample data). */
export function SubjectProfile({ subject }: { subject: DemoSubject }) {
  const isVenue = subject.kind === 'venue';
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-sm text-zinc-500">
        <Link href="/reviews" className="hover:underline">
          Reviews
        </Link>{' '}
        /{' '}
        <Link
          href={isVenue ? '/reviews' : '/reviews?tab=artists'}
          className="hover:underline"
        >
          {isVenue ? 'Venues' : 'Artists'}
        </Link>{' '}
        / <span className="text-zinc-800">{subject.name}</span>
      </nav>

      <section className="shadow-xs overflow-hidden rounded-3xl border border-zinc-200/90 bg-white">
        <div
          className="h-1.5"
          style={{ background: 'linear-gradient(90deg,#8a3a22,#d4622a)' }}
        />
        <div className="flex flex-col gap-8 p-6 sm:p-9 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <SampleDataTag className="mb-3" />
            <h1 className="text-4xl font-extrabold leading-none tracking-tight text-zinc-900 sm:text-5xl">
              {subject.name}
            </h1>
            <p className="mt-3 text-base text-zinc-600">
              {subject.location ? `${subject.location} · ` : ''}
              {subject.reviewCount} member reviews
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href={`/search?q=${encodeURIComponent(subject.name)}`}
                className="flex h-11 items-center rounded-full bg-zinc-900 px-6 text-[15px] font-semibold text-white hover:bg-zinc-800"
              >
                Find upcoming shows
              </Link>
              <Link
                href="/reviews/journal"
                className="flex h-11 items-center rounded-full border border-zinc-300 bg-white px-6 text-[15px] font-semibold text-zinc-900 hover:bg-zinc-50"
              >
                Log a show
              </Link>
            </div>
          </div>

          <div className="shrink-0 text-center">
            <RatingPill
              rating={subject.rating}
              className="flex-col items-center gap-0 px-8 py-5"
              textClassName="text-6xl tracking-tight"
            />
          </div>

          <ul
            aria-label="Rating breakdown"
            className="flex w-full shrink-0 flex-col gap-2.5 lg:w-96"
          >
            {subject.categories.map((category) => (
              <li
                key={category.label}
                className="flex items-center gap-3 text-sm"
              >
                <span className="w-36 shrink-0 font-semibold text-zinc-800">
                  {category.label}
                </span>
                <div className="h-2.5 flex-1 rounded-full bg-zinc-200/80">
                  <div
                    className="h-2.5 rounded-full"
                    style={{
                      width: `${(category.value / 5) * 100}%`,
                      backgroundColor: scoreColor(category.value * 20),
                    }}
                  />
                </div>
                <span className="w-8 text-right font-extrabold">
                  {category.value.toFixed(1)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-3xl border border-zinc-200/90 bg-white p-6">
            <h2 className="text-xl font-bold text-zinc-900">Good to know</h2>
            <ul className="flex flex-col gap-3.5">
              {subject.tips.map((tip) => (
                <li
                  key={tip.label}
                  className="flex gap-3 text-base leading-snug"
                >
                  <span aria-hidden="true" className="mt-0.5 text-emerald-600">
                    ✓
                  </span>
                  <span>
                    <span className="font-semibold">{tip.label}: </span>
                    {tip.value}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="mr-1 text-[13px] font-bold text-zinc-500">
                Sample reviewers say it&apos;s best for
              </span>
              {subject.bestFor.map((item) => (
                <span
                  key={item}
                  className="rounded-full bg-zinc-100 px-3.5 py-1 text-sm font-semibold"
                >
                  {item}
                </span>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-5 rounded-3xl border border-zinc-200/90 bg-white p-6">
            <h2 className="text-xl font-bold text-zinc-900">Member reviews</h2>
            {subject.reviews.map((r) => (
              <article
                key={r.id}
                className="flex gap-4 border-t border-zinc-100 pt-5"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-base font-bold">
                  S
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[15px] font-bold">
                      Sample reviewer{' '}
                      <span className="font-medium text-zinc-500">
                        · attended {r.attended}
                      </span>
                    </div>
                    <RatingPill
                      rating={r.rating}
                      textClassName="text-[15px]"
                      className="px-2.5 py-1"
                    />
                  </div>
                  <div className="text-[13px] text-zinc-500">{r.context}</div>
                  <p className="text-[15px] leading-relaxed text-zinc-700">
                    {r.text}
                  </p>
                </div>
              </article>
            ))}
          </section>
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-80">
          <div className="flex flex-col gap-2.5 rounded-3xl border border-zinc-200/90 bg-white p-5">
            <h2 className="text-lg font-bold text-zinc-900">
              How ratings will work
            </h2>
            <p className="text-sm leading-relaxed text-zinc-600">
              Only members who logged the show can review it. Averages appear
              once there are at least 3 reviews. Nothing is imported from other
              sites.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
