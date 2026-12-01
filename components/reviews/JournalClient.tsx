'use client';

import React, { useState } from 'react';
import {
  DEMO_JOURNAL,
  type DemoCategory,
  type DemoJournalEntry,
} from '@/lib/reviews-demo/data';
import { scoreColor } from '@/components/index/ScoreTiles';
import { RatingPill } from './RatingPill';

interface LogOption {
  artist: string;
  venue: string;
  date: string;
  initials: string;
}

const LOG_OPTIONS: LogOption[] = [
  {
    artist: 'Sample headliner',
    venue: 'The Church Nightclub',
    date: 'Sat, Nov 21',
    initials: 'SH',
  },
  {
    artist: 'Sample headliner',
    venue: 'Ogden Theatre',
    date: 'Fri, Nov 27',
    initials: 'SH',
  },
  {
    artist: 'Sample headliner',
    venue: 'Bluebird Theater',
    date: 'Sat, Nov 28',
    initials: 'SH',
  },
];

const SLIDER_LABELS = ['Performance', 'Sound', 'Crowd'];

type DisplayEntry = DemoJournalEntry & { justAdded?: boolean };

/**
 * Journal demo: sample entries plus a "Log a show" form. Entries added here live only in this
 * page's memory (React state) so the demo is interactive; nothing is sent to a server or saved.
 */
export function JournalClient() {
  const [entries, setEntries] = useState<DisplayEntry[]>(DEMO_JOURNAL);
  const [showIndex, setShowIndex] = useState(0);
  const [rating, setRating] = useState(4);
  const [sliders, setSliders] = useState<number[]>([4, 4, 4]);
  const [note, setNote] = useState('');
  const [visibility, setVisibility] =
    useState<DemoJournalEntry['visibility']>('Only me');

  function save(event: React.FormEvent) {
    event.preventDefault();
    const option = LOG_OPTIONS[showIndex] ?? LOG_OPTIONS[0];
    const categories: DemoCategory[] = SLIDER_LABELS.map((label, i) => ({
      label,
      value: sliders[i],
    }));
    setEntries((current) => [
      {
        id: `new-${current.length + 1}`,
        initials: option.initials,
        artist: option.artist,
        venue: option.venue,
        date: option.date,
        rating,
        categories,
        note: note.trim() || 'No notes added.',
        visibility,
        justAdded: true,
      },
      ...current,
    ]);
    setNote('');
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900">
          My concert journal
        </h1>
        <p className="mt-2 text-base text-zinc-600">
          Log the shows you went to. Rate the artist, the venue and the night.
          Private unless you say otherwise.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="text-[13px] font-bold uppercase tracking-widest text-zinc-500">
            November 2026
          </div>
          {entries.map((entry) => (
            <article
              key={entry.id}
              data-testid="journal-entry"
              className="flex gap-5 rounded-3xl border border-zinc-200/90 bg-white p-5 sm:p-6"
            >
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-300 via-pink-600 to-purple-950 text-2xl font-extrabold text-white">
                {entry.initials}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold text-zinc-900">
                      {entry.artist}
                    </h2>
                    <p className="mt-0.5 text-sm text-zinc-500">
                      {entry.venue} · {entry.date}
                    </p>
                  </div>
                  <RatingPill rating={entry.rating} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {entry.categories.map((c) => (
                    <span
                      key={c.label}
                      className="rounded-full bg-zinc-100 px-3 py-1 text-[13px] font-semibold"
                    >
                      {c.label} {c.value.toFixed(1)}
                    </span>
                  ))}
                </div>
                <p className="text-[15px] leading-relaxed text-zinc-700">
                  {entry.note}
                </p>
                <div className="flex items-center justify-between text-[13px] text-zinc-500">
                  <span>
                    {entry.visibility === 'Only me'
                      ? 'Only me'
                      : 'Shared with invited members'}
                  </span>
                  {entry.justAdded && (
                    <span className="font-semibold text-amber-800">
                      Added just now · demo, not saved
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        <form
          onSubmit={save}
          aria-label="Log a show"
          className="flex w-full shrink-0 flex-col gap-5 rounded-3xl border border-zinc-200/90 bg-white p-6 lg:w-96"
        >
          <h2 className="text-xl font-bold text-zinc-900">Log a show</h2>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="journal-show"
              className="text-[13px] font-semibold text-zinc-600"
            >
              Which show
            </label>
            <select
              id="journal-show"
              value={showIndex}
              onChange={(e) => setShowIndex(Number(e.target.value))}
              className="h-11 rounded-xl border border-zinc-300 bg-white px-3 text-[15px]"
            >
              {LOG_OPTIONS.map((o, i) => (
                <option key={`${o.venue}-${o.date}`} value={i}>
                  {o.artist} · {o.venue} · {o.date}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-[13px] font-semibold text-zinc-600">
              Overall
            </legend>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                  aria-pressed={rating === value}
                  className="rounded-md p-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-zinc-900"
                >
                  <svg
                    width="30"
                    height="30"
                    viewBox="0 0 24 24"
                    fill={value <= rating ? '#18181b' : 'none'}
                    stroke="#18181b"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z" />
                  </svg>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-3.5">
            {SLIDER_LABELS.map((label, i) => (
              <div key={label}>
                <label
                  htmlFor={`journal-slider-${i}`}
                  className="flex justify-between text-[13px] font-semibold text-zinc-600"
                >
                  <span>{label}</span>
                  <span>{sliders[i].toFixed(1)}</span>
                </label>
                <input
                  id={`journal-slider-${i}`}
                  type="range"
                  min={1}
                  max={5}
                  step={0.5}
                  value={sliders[i]}
                  onChange={(e) =>
                    setSliders((current) =>
                      current.map((v, j) =>
                        j === i ? Number(e.target.value) : v,
                      ),
                    )
                  }
                  className="mt-1.5 w-full"
                  style={{ accentColor: scoreColor(sliders[i] * 20) }}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="journal-note"
              className="text-[13px] font-semibold text-zinc-600"
            >
              Your notes
            </label>
            <textarea
              id="journal-note"
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What stood out? Anything someone going next time should know?"
              className="resize-none rounded-xl border border-zinc-300 px-3.5 py-3 text-[15px]"
            />
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-[13px] font-semibold text-zinc-600">
              Who can see this
            </legend>
            <div className="flex gap-2">
              {(['Only me', 'Invited members'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={visibility === value}
                  onClick={() => setVisibility(value)}
                  className={`h-11 flex-1 rounded-xl text-sm transition-colors ${
                    visibility === value
                      ? 'border-2 border-zinc-900 font-bold text-zinc-900'
                      : 'border border-zinc-300 font-semibold text-zinc-600'
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>

          <button
            type="submit"
            className="h-12 rounded-full bg-zinc-900 text-base font-semibold text-white hover:bg-zinc-800"
          >
            Save entry
          </button>
          <p className="text-center text-xs text-amber-800">
            Demo only: entries stay on this page and are not saved.
          </p>
        </form>
      </div>
    </div>
  );
}
