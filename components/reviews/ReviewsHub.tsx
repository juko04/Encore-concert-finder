import React from 'react';
import Link from 'next/link';
import {
  DEMO_ARTISTS,
  DEMO_JOURNAL,
  DEMO_VENUES,
  subjectHref,
  type DemoSubject,
} from '@/lib/reviews-demo/data';
import { RatingPill } from './RatingPill';

export type ReviewsHubTab = 'venues' | 'artists';

function SubjectCard({ subject }: { subject: DemoSubject }) {
  return (
    <Link
      href={subjectHref(subject)}
      data-testid={`review-card-${subject.slug}`}
      className="group flex gap-5 rounded-3xl border border-zinc-200/90 bg-white p-5 transition-shadow hover:shadow-md sm:p-6"
    >
      <div className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-950 to-orange-900 text-xl font-extrabold text-white">
        {subject.initials}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-zinc-900 group-hover:underline">
              {subject.name}
            </h2>
            {subject.location && (
              <p className="mt-0.5 text-sm text-zinc-500">{subject.location}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <RatingPill rating={subject.rating} />
            <span className="text-[13px] text-zinc-500">
              {subject.reviewCount} reviews
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {subject.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-zinc-100 px-3 py-1 text-[13px] font-semibold text-zinc-800"
            >
              {tag}
            </span>
          ))}
        </div>
        <p className="text-[15px] leading-relaxed text-zinc-700">
          &ldquo;{subject.quote}&rdquo;{' '}
          <span className="text-[13px] text-zinc-500">· {subject.quoteBy}</span>
        </p>
      </div>
    </Link>
  );
}

/** General reviews page: browse venues or artists; each card opens a profile. */
export function ReviewsHub({ tab }: { tab: ReviewsHubTab }) {
  const subjects = tab === 'artists' ? DEMO_ARTISTS : DEMO_VENUES;
  const recent = DEMO_JOURNAL;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900">
          Reviews
        </h1>
        <p className="mt-2 text-base text-zinc-600">
          Firsthand takes from Encore members on venues, artists and the night
          itself.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="What to browse"
        className="inline-flex gap-1.5 self-start rounded-full bg-zinc-200/70 p-1.5"
      >
        {(['venues', 'artists'] as const).map((value) => {
          const active = tab === value;
          return (
            <Link
              key={value}
              role="tab"
              aria-selected={active}
              href={value === 'venues' ? '/reviews' : '/reviews?tab=artists'}
              className={`rounded-full px-5 py-2 text-sm font-semibold capitalize transition-colors ${
                active
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-700 hover:bg-white/70'
              }`}
            >
              {value}
            </Link>
          );
        })}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {subjects.map((subject) => (
            <SubjectCard key={subject.slug} subject={subject} />
          ))}
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-80">
          <div className="flex flex-col gap-4 rounded-3xl border border-zinc-200/90 bg-white p-5">
            <h2 className="text-lg font-bold text-zinc-900">Your journal</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-zinc-50 p-3.5">
                <div className="text-3xl font-extrabold leading-none">
                  {DEMO_JOURNAL.length}
                </div>
                <div className="mt-1 text-[13px] text-zinc-600">
                  Shows logged
                </div>
              </div>
              <div className="rounded-2xl bg-zinc-50 p-3.5">
                <div className="text-3xl font-extrabold leading-none">
                  {DEMO_JOURNAL.filter((e) => e.note).length}
                </div>
                <div className="mt-1 text-[13px] text-zinc-600">
                  Notes written
                </div>
              </div>
            </div>
            <Link
              href="/reviews/journal"
              className="flex h-12 items-center justify-center rounded-full bg-zinc-900 text-[15px] font-semibold text-white hover:bg-zinc-800"
            >
              Log a show
            </Link>
            <p className="text-[13px] leading-relaxed text-zinc-500">
              New entries are private by default. You choose whether to share
              with invited members.
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-3xl border border-zinc-200/90 bg-white p-5">
            <h2 className="text-lg font-bold text-zinc-900">Recently logged</h2>
            {recent.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-semibold text-zinc-900">
                    {entry.artist}
                  </div>
                  <div className="truncate text-[13px] text-zinc-500">
                    {entry.venue}
                  </div>
                </div>
                <RatingPill
                  rating={entry.rating}
                  textClassName="text-[15px]"
                  className="px-2.5 py-1"
                />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
