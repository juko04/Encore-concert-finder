/**
 * SAMPLE reviews for the demo preview. Everything in this file is invented for demonstration:
 * the ratings, counts, quotes and tips are NOT real member reviews and must never be shown
 * outside the guarded demo (see ./guard.ts), nor written to any user table.
 */

export type DemoSubjectKind = 'venue' | 'artist';

export interface DemoCategory {
  label: string;
  value: number;
}

export interface DemoReview {
  id: string;
  attended: string;
  context: string;
  rating: number;
  text: string;
}

export interface DemoRow {
  label: string;
  value: string;
}

export interface DemoSubject {
  kind: DemoSubjectKind;
  slug: string;
  name: string;
  location?: string;
  initials: string;
  rating: number;
  reviewCount: number;
  upcomingNote?: string;
  categories: DemoCategory[];
  tags: string[];
  quote: string;
  quoteBy: string;
  bestFor: string[];
  tips: DemoRow[];
  /** Rows for the "Know the artist" / "Plan your night" blocks on the concert page. */
  insightRows: DemoRow[];
  valueCheck?: { yes: number; total: number };
  reviews: DemoReview[];
}

export interface DemoPairing {
  artistSlug: string;
  venueSlug: string;
  rating: number;
  reviewCount: number;
  tags: string[];
  quote: string;
}

export interface DemoJournalEntry {
  id: string;
  initials: string;
  artist: string;
  venue: string;
  date: string;
  rating: number;
  categories: DemoCategory[];
  note: string;
  visibility: 'Only me' | 'Invited members';
}

const VENUE_CATEGORIES = (
  sound: number,
  sightlines: number,
  entry: number,
  bar: number,
  home: number,
): DemoCategory[] => [
  { label: 'Sound', value: sound },
  { label: 'Sightlines', value: sightlines },
  { label: 'Staff and entry', value: entry },
  { label: 'Bar and drinks', value: bar },
  { label: 'Getting there and home', value: home },
];

const ARTIST_CATEGORIES = (
  live: number,
  mix: number,
  crowd: number,
  worth: number,
): DemoCategory[] => [
  { label: 'Live performance', value: live },
  { label: 'Sound and mix', value: mix },
  { label: 'Crowd energy', value: crowd },
  { label: 'Worth the ticket', value: worth },
];

const review = (
  id: string,
  attended: string,
  context: string,
  rating: number,
  text: string,
): DemoReview => ({ id, attended, context, rating, text });

export const DEMO_VENUES: DemoSubject[] = [
  {
    kind: 'venue',
    slug: 'the-church-nightclub',
    name: 'The Church Nightclub',
    location: 'Denver, CO',
    initials: 'CN',
    rating: 4.3,
    reviewCount: 12,
    categories: VENUE_CATEGORIES(4.6, 3.9, 4.2, 3.8, 4.0),
    tags: ['Sound carries well', 'Easy entry', 'Late nights'],
    quote: 'Packed floor, but the sound still reached the back of the room.',
    quoteBy: 'Sample reviewer, attended Oct 2026',
    bestFor: ['Dance nights', 'Late shows', 'Standing near the front'],
    tips: [
      {
        label: 'Sound',
        value: 'Sample reviewers say it is strongest near the soundboard.',
      },
      {
        label: 'Getting in',
        value: 'Sample reviewers say entry moved quickly.',
      },
      {
        label: 'Before you go',
        value: 'Check the venue site for age policy, doors and parking.',
      },
    ],
    insightRows: [
      {
        label: 'Getting in',
        value: 'Entry moved quickly for most sample reviewers.',
      },
      { label: 'Best sound', value: 'Strongest near the soundboard.' },
      {
        label: 'Getting home',
        value: 'Plan a ride. Check the venue site for parking.',
      },
    ],
    valueCheck: { yes: 9, total: 12 },
    reviews: [
      review(
        'cn-1',
        'Oct 2026',
        'Saw a sample headliner',
        4.5,
        'Packed floor, but the sound carried to the back. Entry was quick and the staff kept the line moving.',
      ),
      review(
        'cn-2',
        'Sep 2026',
        'Saw a sample headliner',
        4.0,
        'Good room for a late show. The bar line got long between sets, so I ordered early.',
      ),
      review(
        'cn-3',
        'Aug 2026',
        'Saw a sample headliner',
        4.5,
        'Easy to get to, and the ride home was simple. I would go back for another small show.',
      ),
    ],
  },
  {
    kind: 'venue',
    slug: 'ogden-theatre',
    name: 'Ogden Theatre',
    location: 'Denver, CO',
    initials: 'OT',
    rating: 4.5,
    reviewCount: 31,
    categories: VENUE_CATEGORIES(4.5, 4.7, 4.3, 3.9, 4.1),
    tags: ['Good sightlines', 'Balcony views', 'Busy bar'],
    quote:
      'Balcony was the move. I could see the whole stage without fighting the crowd.',
    quoteBy: 'Sample reviewer, attended Sep 2026',
    bestFor: ['Seeing the whole stage', 'Bigger touring acts'],
    tips: [
      {
        label: 'Sightlines',
        value: 'Sample reviewers like the upper level for a clear view.',
      },
      {
        label: 'Before you go',
        value: 'Check the venue site for age policy, doors and parking.',
      },
    ],
    insightRows: [
      { label: 'Best view', value: 'Upper level, per sample reviewers.' },
      { label: 'Bar', value: 'Gets busy between sets.' },
    ],
    reviews: [
      review(
        'ot-1',
        'Sep 2026',
        'Saw a sample headliner',
        5.0,
        'Balcony was the move. I could see the whole stage without fighting the crowd.',
      ),
      review(
        'ot-2',
        'Aug 2026',
        'Saw a sample headliner',
        4.0,
        'Great room. Allow extra time for the bar line.',
      ),
    ],
  },
  {
    kind: 'venue',
    slug: 'bluebird-theater',
    name: 'Bluebird Theater',
    location: 'Denver, CO',
    initials: 'BT',
    rating: 4.4,
    reviewCount: 18,
    categories: VENUE_CATEGORIES(4.4, 4.3, 4.4, 4.0, 4.2),
    tags: ['Intimate', 'Standing room', 'Good for newer artists'],
    quote:
      'Small room, so you feel every note. Get there early for a spot up front.',
    quoteBy: 'Sample reviewer, attended Nov 2026',
    bestFor: ['Quiet sets', 'Newer artists', 'Getting close'],
    tips: [
      {
        label: 'Crowd',
        value: 'Sample reviewers say it fills early for popular acts.',
      },
      {
        label: 'Before you go',
        value: 'Check the venue site for age policy, doors and parking.',
      },
    ],
    insightRows: [
      { label: 'Room', value: 'Small and close to the stage.' },
      { label: 'Arrive', value: 'Early, if you want a spot near the front.' },
    ],
    reviews: [
      review(
        'bt-1',
        'Nov 2026',
        'Saw a sample headliner',
        4.5,
        'Quiet, focused crowd and the piano sounded great in a small room.',
      ),
    ],
  },
  {
    kind: 'venue',
    slug: 'fox-theatre',
    name: 'Fox Theatre',
    location: 'Boulder, CO',
    initials: 'FT',
    rating: 4.1,
    reviewCount: 9,
    categories: VENUE_CATEGORIES(4.0, 3.8, 4.2, 3.9, 4.3),
    tags: ['Loud', 'Tight crowd', 'Early doors'],
    quote: 'Great energy, but bring earplugs if you stand near the speakers.',
    quoteBy: 'Sample reviewer, attended Aug 2026',
    bestFor: ['High-energy shows', 'Standing near the front'],
    tips: [
      {
        label: 'Sound',
        value: 'Sample reviewers say it gets loud near the speakers.',
      },
      {
        label: 'Before you go',
        value: 'Check the venue site for age policy, doors and parking.',
      },
    ],
    insightRows: [
      { label: 'Sound', value: 'Loud near the speakers. Earplugs help.' },
      { label: 'Crowd', value: 'Tight when popular acts play.' },
    ],
    reviews: [
      review(
        'ft-1',
        'Aug 2026',
        'Saw a sample headliner',
        4.0,
        'Great energy, but bring earplugs if you stand near the speakers.',
      ),
    ],
  },
];

export const DEMO_ARTISTS: DemoSubject[] = [
  {
    kind: 'artist',
    slug: 'ely-oaks',
    name: 'Ely Oaks',
    initials: 'EO',
    rating: 4.5,
    reviewCount: 8,
    categories: ARTIST_CATEGORIES(4.6, 4.3, 4.7, 4.4),
    tags: ['Tight live set', 'Crowd sings along'],
    quote: 'Sounded just like the record, and the crowd knew every word.',
    quoteBy: 'Sample reviewer, attended Oct 2026',
    bestFor: ['Singing along', 'Small rooms'],
    tips: [
      {
        label: 'Live show',
        value: 'Sample reviewers describe a tight, high-energy set.',
      },
    ],
    insightRows: [
      {
        label: 'Live reputation',
        value: 'Strong. Sample reviewers rate the live show 4.5 out of 5.',
      },
      { label: 'Crowd', value: 'Sing-along, high energy, mostly standing.' },
    ],
    reviews: [
      review(
        'eo-1',
        'Oct 2026',
        'Saw them at a small club',
        5.0,
        'Sounded just like the record, and the crowd knew every word.',
      ),
      review(
        'eo-2',
        'Aug 2026',
        'Saw them at a festival',
        4.0,
        'Shorter set than I hoped, but great energy.',
      ),
    ],
  },
  {
    kind: 'artist',
    slug: 'hania-rani',
    name: 'Hania Rani',
    initials: 'HR',
    rating: 4.7,
    reviewCount: 14,
    categories: ARTIST_CATEGORIES(4.9, 4.6, 4.2, 4.8),
    tags: ['Quiet crowd', 'Piano-led', 'Seated or standing'],
    quote: 'A quiet, focused room and the piano sounded incredible.',
    quoteBy: 'Sample reviewer, attended Nov 2026',
    bestFor: ['Listening closely', 'Small rooms'],
    tips: [
      {
        label: 'Crowd',
        value: 'Sample reviewers say the room stays very quiet.',
      },
    ],
    insightRows: [
      { label: 'Live reputation', value: 'Very strong in small rooms.' },
    ],
    reviews: [
      review(
        'hr-1',
        'Nov 2026',
        'Saw them at a small theater',
        4.5,
        'Quiet, focused crowd and the piano sounded great in a small room.',
      ),
    ],
  },
  {
    kind: 'artist',
    slug: 'the-cure',
    name: 'The Cure',
    initials: 'TC',
    rating: 4.8,
    reviewCount: 22,
    categories: ARTIST_CATEGORIES(4.9, 4.8, 4.7, 4.6),
    tags: ['Long set', 'Big singalongs'],
    quote:
      'A long set with a great mix of songs. Worth the climb up the stairs.',
    quoteBy: 'Sample reviewer, attended Nov 2026',
    bestFor: ['Big crowds', 'Long sets'],
    tips: [
      {
        label: 'Live show',
        value: 'Sample reviewers mention a long set list.',
      },
    ],
    insightRows: [
      { label: 'Live reputation', value: 'Very strong. Long sets.' },
    ],
    reviews: [
      review(
        'tc-1',
        'Nov 2026',
        'Saw them at an amphitheater',
        5.0,
        'A long set with a great mix of songs.',
      ),
    ],
  },
  {
    kind: 'artist',
    slug: 'denver-jazz-collective',
    name: 'Denver Jazz Collective',
    initials: 'DJ',
    rating: 4.1,
    reviewCount: 5,
    categories: ARTIST_CATEGORIES(4.5, 3.4, 4.5, 4.9),
    tags: ['Free shows', 'Relaxed'],
    quote: 'Free and relaxed. Bring a blanket.',
    quoteBy: 'Sample reviewer, attended Nov 2026',
    bestFor: ['Outdoor afternoons', 'Free shows'],
    tips: [
      {
        label: 'Outdoors',
        value: 'Sample reviewers suggest bringing a blanket.',
      },
    ],
    insightRows: [
      { label: 'Live reputation', value: 'Relaxed, friendly crowds.' },
    ],
    reviews: [
      review(
        'dj-1',
        'Nov 2026',
        'Saw them at an outdoor park',
        4.0,
        'Free and relaxed. The sound got thin from the back of the lawn.',
      ),
    ],
  },
];

export const DEMO_PAIRINGS: DemoPairing[] = [
  {
    artistSlug: 'ely-oaks',
    venueSlug: 'the-church-nightclub',
    rating: 4.6,
    reviewCount: 3,
    tags: ['Worth staying late'],
    quote: 'The small room made the set feel bigger than it was.',
  },
];

export const DEMO_JOURNAL: DemoJournalEntry[] = [
  {
    id: 'j-1',
    initials: 'HR',
    artist: 'Hania Rani',
    venue: 'Bluebird Theater',
    date: 'Sat, Nov 14',
    rating: 4.5,
    categories: [
      { label: 'Performance', value: 5 },
      { label: 'Sound', value: 4.5 },
      { label: 'Crowd', value: 4 },
    ],
    note: 'Quiet, focused crowd, and the piano sounded great in a small room. The gap between doors and the set was short, so I would arrive early.',
    visibility: 'Only me',
  },
  {
    id: 'j-2',
    initials: 'DJ',
    artist: 'Denver Jazz Collective',
    venue: 'Civic Center Park',
    date: 'Sun, Nov 15',
    rating: 4,
    categories: [
      { label: 'Performance', value: 4.5 },
      { label: 'Sound', value: 3 },
      { label: 'Crowd', value: 4.5 },
    ],
    note: 'Free and relaxed. Bring a blanket. The sound got thin from the back of the lawn.',
    visibility: 'Invited members',
  },
  {
    id: 'j-3',
    initials: 'TC',
    artist: 'The Cure',
    venue: 'Red Rocks Amphitheatre',
    date: 'Sat, Nov 7',
    rating: 5,
    categories: [
      { label: 'Performance', value: 5 },
      { label: 'Sound', value: 5 },
      { label: 'Crowd', value: 4.5 },
    ],
    note: 'Long set and a great mix of songs. Worth the climb up the stairs.',
    visibility: 'Only me',
  },
];

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]+/g, '');

export function findDemoVenue(name?: string | null): DemoSubject | null {
  if (!name) return null;
  const key = normalize(name);
  return DEMO_VENUES.find((v) => normalize(v.name) === key) ?? null;
}

export function findDemoArtist(name?: string | null): DemoSubject | null {
  if (!name) return null;
  const key = normalize(name);
  return DEMO_ARTISTS.find((a) => normalize(a.name) === key) ?? null;
}

export function findDemoSubject(
  kind: DemoSubjectKind,
  slug: string,
): DemoSubject | null {
  const list = kind === 'venue' ? DEMO_VENUES : DEMO_ARTISTS;
  return list.find((s) => s.slug === slug) ?? null;
}

export function findDemoPairing(
  artist: DemoSubject | null,
  venue: DemoSubject | null,
): DemoPairing | null {
  if (!artist || !venue) return null;
  return (
    DEMO_PAIRINGS.find(
      (p) => p.artistSlug === artist.slug && p.venueSlug === venue.slug,
    ) ?? null
  );
}

export function subjectHref(subject: DemoSubject): string {
  return `/reviews/${subject.kind}s/${subject.slug}`;
}
