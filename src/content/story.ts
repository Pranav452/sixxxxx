import type { StaticImageData } from 'next/image';

import june from '@/assets/photos/2026-06-13.jpg';
import july from '@/assets/photos/2026-07-11.jpg';
import august from '@/assets/photos/2026-08-12.jpg';
import september from '@/assets/photos/2026-09-12.jpg';
import october from '@/assets/photos/2026-10-12.jpg';
import november from '@/assets/photos/2026-11-12.jpg';

/* ────────────────────────────────────────────────────────────────────────
   EVERY word and photo on the site lives in this one file.

   • Swap which photo belongs to which month: change that chapter's
     `photo:` line (photos are named by the date they were taken).
   • Add / replace photos: drop them in /photos-raw and run `npm run photos`,
     then import the new file name above.
   ──────────────────────────────────────────────────────────────────────── */

export interface Chapter {
  id: string;
  numeral: string;
  month: string;
  year: number;
  kicker: string;
  title: string;
  body: string[];
  /** a small extra line, shown in italics under the paragraph */
  note: string;
  /** null = typographic chapter with no photo (December) */
  photo: StaticImageData | null;
  photoAlt: string;
  /** CSS object-position, only used if a photo ever has to be cropped */
  focus?: string;
}

export interface Story {
  herName: string;
  petName: string;
  from: string;
  /** when it all started (IST) — drives the live counter */
  start: string;
  anniversary: string;
  /** the app screen around the book (copies the Pinterest reference) */
  book: {
    title: string;
    caption: string;
    coverTitle: string;
    coverSub: string;
    backCover: string;
  };
  /** spread 1, left page: the opening handwritten letter */
  letter: {
    date: string;
    greeting: string;
    body: string[];
    signoff: string;
    name: string;
  };
  /** spread 2: one page each */
  us: {
    her: { initial: string; name: string; label: string; notes: string[] };
    him: { initial: string; name: string; label: string; notes: string[] };
  };
  envelope: {
    toLine: string;
    to: string;
    seal: string;
    hint: string;
    stamp: { value: string; label: string; postmark: string };
    card: { lead: string; title: string; date: string; foot: string };
  };
  hero: {
    eyebrow: string;
    title: string;
    name: string;
    tagline: string;
    counterLabel: string;
    scrollCue: string;
  };
  chapters: Chapter[];
  cake: {
    eyebrow: string;
    title: string;
    sub: string;
    wishButton: string;
    cutHint: string;
    toasts: string[];
  };
  finale: {
    eyebrow: string;
    title: string;
    lines: string[];
    signoff: string;
    replayFireworks: string;
    replayIntro: string;
  };
}

export const story: Story = {
  herName: 'Mimus',
  petName: 'babydoll',
  from: 'Pranav',
  start: '2026-06-12T00:00:00+05:30',
  anniversary: '2026-12-12T00:00:00+05:30',

  book: {
    title: 'Love Story',
    caption: 'pov: six months of us, in a scrapbook that feels like a dream ✨',
    coverTitle: 'the story of us',
    coverSub: 'Mimus & Pranav · 12.06.2026 — 12.12.2026',
    backCover: 'made with love, for my babydoll · 12.12.2026',
  },

  letter: {
    date: '12 December 2026',
    greeting: 'My dear Mimus,',
    body: [
      'Six months, one hundred and eighty-three days, way too many coincidences — and every single moment with you has felt like magic.',
      'So I made you this little book, so we can flip back through us whenever we want: Fanaswadi, the five days, the garba nights, Diwali, and all the days we did absolutely nothing together.',
      "Here's to us, babydoll — and to the next sixty years.",
    ],
    signoff: 'Yours, always,',
    name: 'Pranav',
  },

  us: {
    her: {
      initial: 'M',
      name: 'Mimus',
      label: 'my girlfriend',
      notes: ['my babydoll', 'garba queen', 'exactly me, in a female body', 'makes doing nothing the best plan'],
    },
    him: {
      initial: 'P',
      name: 'Pranav',
      label: 'your boyfriend',
      notes: ['fell for you in Fanaswadi', "never thought he'd do a trip", 'will preserve us, no matter what'],
    },
  },

  envelope: {
    toLine: 'for my babydoll',
    to: 'Mimus',
    seal: 'ready?',
    hint: 'tap the stamp',
    stamp: { value: '6', label: 'months', postmark: '12 · XII · 2026' },
    card: {
      lead: "You're invited to celebrate",
      title: 'six months of us',
      date: '12 June — 12 December 2026',
      foot: 'with all my love',
    },
  },

  hero: {
    eyebrow: '12 · 06 · 2026  —  12 · 12 · 2026',
    title: 'Happy 6 Months',
    name: 'Mimus',
    tagline:
      'For my babydoll — six months of coincidences, adventures, garba nights and doing absolutely nothing together. Every single moment felt like magic.',
    counterLabel: 'together for',
    scrollCue: 'our story',
  },

  chapters: [
    {
      id: 'june',
      numeral: 'I',
      month: 'June',
      year: 2026,
      kicker: '12 June · Fanaswadi',
      title: 'Where it all began',
      body: [
        "On the 12th of June we exchanged our words — that we wanted to be in a relationship. We'd found so many similarities in each other, there were way too many coincidences going on, and every moment with you felt magical. Yes, we didn't know what we were yet, but we hit it off so good. Honestly, I fell for you so badly right there in Fanaswadi, and I thought you might be the person. And guess what — you are.",
      ],
      note: 'Some days you just know will matter forever. That was ours.',
      photo: june,
      photoAlt: 'Us in June',
    },
    {
      id: 'july',
      numeral: 'II',
      month: 'July',
      year: 2026,
      kicker: 'July · the five-day stretch',
      title: 'Five days, and I was sure',
      body: [
        'This month was sooo good — especially that five-day stretch of being with you, together. It was a get-to-know-each-other-even-better kind of time, and spending days and nights with you made me so much closer to you, and so sure about us.',
      ],
      note: 'Five days was all it took to stop wondering.',
      photo: july,
      photoAlt: 'Us in July',
    },
    {
      id: 'august',
      numeral: 'III',
      month: 'August',
      year: 2026,
      kicker: 'August · together, differently',
      title: 'Apart, but never away',
      body: [
        'The entire month we had very little physical contact, but we were together the entire time — and being together this way, I got to know so many new sides of you.',
      ],
      note: 'Turns out distance was just another way of getting closer.',
      photo: august,
      photoAlt: 'Us in August',
    },
    {
      id: 'september',
      numeral: 'IV',
      month: 'September',
      year: 2026,
      kicker: 'September · new adventures',
      title: 'Back at it',
      body: ['And then we were back at it — full-on new adventures, and way too much darubazi. So much fun, again.'],
      note: 'Every plan was better because it had you in it.',
      photo: september,
      photoAlt: 'Us in September',
    },
    {
      id: 'october',
      numeral: 'V',
      month: 'October',
      year: 2026,
      kicker: 'October · oye hoye',
      title: 'The trip & the garba nights',
      body: [
        'The trip — oye hoye! I never thought I would do a trip, but you know what, it happened, and it was a success. And after that? Garba every single day. Oye hoye hoye.',
      ],
      note: 'Spinning all night, and somehow my eyes always found you.',
      photo: october,
      photoAlt: 'Us in October',
    },
    {
      id: 'november',
      numeral: 'VI',
      month: 'November',
      year: 2026,
      kicker: 'November · bhot tez gaya',
      title: 'Diwali, and doing nothing',
      body: [
        "November was Diwali — honestly, Diwali is all I can remember because November went bhot tez. But yeah, I remember every single day of being with you, just spending time left and right, aimlessly doing absolutely nothing productive. It was so much fun for me, because you're exactly me — just in a female body.",
      ],
      note: 'Doing nothing with you will always be my favourite plan.',
      photo: november,
      photoAlt: 'Us in November',
    },
    {
      id: 'december',
      numeral: 'VII',
      month: 'December',
      year: 2026,
      kicker: 'December · birthday month',
      title: 'Your birthday, our six months',
      body: [
        "Deccc — birthday, babygirl, birthdayyyy! I'm so happy about it. It's only been 12 days, and six months moved by like a breeze.",
        'Sixty more years together with you, through this entire journey. I love you. We have our tu-tu me-me — but yes, I will do everything to preserve us, no matter what.',
      ],
      note: 'Six months down. Sixty years to go.',
      photo: null,
      photoAlt: '',
    },
  ],

  cake: {
    eyebrow: 'tonight',
    title: 'Make a wish',
    sub: 'Six candles — one for every month. Blow them out, then cut the cake together: drag the knife across it, any way you like.',
    wishButton: 'Blow out the candles',
    cutHint: 'drag across the cake to cut',
    toasts: [
      'To us.',
      'One for you, one for me.',
      'Okay… one more slice.',
      'Sixty more years of this.',
      'Perfect cut, babydoll.',
      'Save me the piece with the most frosting.',
    ],
  },

  finale: {
    eyebrow: 'always',
    title: "Here's to us",
    lines: [
      'Six months down. Sixty years to go.',
      'Thank you for every coincidence, every adventure, every lazy day and every garba night — and for being exactly you.',
      'I love you, Mimus.',
    ],
    signoff: 'Yours, always',
    replayFireworks: 'Light up the sky again',
    replayIntro: 'Open the envelope again',
  },
};
