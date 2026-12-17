import type { StaticImageData } from 'next/image';
import p06_13 from '@/assets/photos/2026-06-13.jpg';
import p07_11 from '@/assets/photos/2026-07-11.jpg';
import p07_26 from '@/assets/photos/2026-07-26.jpg';
import p08_12 from '@/assets/photos/2026-08-12.jpg';
import p08_18 from '@/assets/photos/2026-08-18.jpg';
import p09_01 from '@/assets/photos/2026-09-01.jpg';
import p09_09 from '@/assets/photos/2026-09-09.jpg';
import p09_12 from '@/assets/photos/2026-09-12.jpg';
import p09_16 from '@/assets/photos/2026-09-16.jpg';
import p09_26 from '@/assets/photos/2026-09-26.jpg';
import p10_10 from '@/assets/photos/2026-10-10.jpg';
import p10_12_2 from '@/assets/photos/2026-10-12-2.jpg';
import p10_12_3 from '@/assets/photos/2026-10-12-3.jpg';
import p10_12 from '@/assets/photos/2026-10-12.jpg';
import p10_19 from '@/assets/photos/2026-10-19.jpg';
import p10_20 from '@/assets/photos/2026-10-20.jpg';
import p11_04 from '@/assets/photos/2026-11-04.jpg';
import p11_12 from '@/assets/photos/2026-11-12.jpg';
import p11_21_2 from '@/assets/photos/2026-11-21-2.jpg';
import p11_21 from '@/assets/photos/2026-11-21.jpg';
import p11_25_2 from '@/assets/photos/2026-11-25-2.jpg';
import p11_25 from '@/assets/photos/2026-11-25.jpg';
import p11_26 from '@/assets/photos/2026-11-26.jpg';
import p11_28_2 from '@/assets/photos/2026-11-28-2.jpg';
import p11_28_3 from '@/assets/photos/2026-11-28-3.jpg';
import p11_28 from '@/assets/photos/2026-11-28.jpg';

/** Every usable photo with month, who is in it, focus point and description. Names: <capture-date>[-n].jpg */
export type MonthId = 'june' | 'july' | 'august' | 'september' | 'october' | 'november' | 'december';

export interface Face {
  /** box in % of the image (0–100) */
  x: number;
  y: number;
  w: number;
  h: number;
  who: 'her' | 'him' | 'other';
}

export interface PhotoMeta {
  id: string;
  src: StaticImageData;
  date: string;
  month: MonthId;
  who: 'both' | 'her' | 'him' | 'group' | 'none';
  orientation: 'portrait' | 'landscape' | 'square';
  /** CSS object-position that keeps the important part when cropped */
  focus: string;
  faces: Face[];
  /** one factual line: setting, what's happening, light/colours */
  desc: string;
  /** e.g. 'hero', 'polaroid', 'locket', 'strip', 'tv', 'phone', 'bw' */
  bestFor: string[];
}

const f = (x: number, y: number, w: number, h: number, who: Face['who']): Face => ({ x, y, w, h, who });

export const photos: PhotoMeta[] = [
  {
    id: '2026-06-13',
    src: p06_13,
    date: '2026-06-13',
    month: 'june',
    who: 'both',
    orientation: 'portrait',
    focus: '50% 35%',
    faces: [f(24, 13, 36, 30, 'him'), f(57, 32, 33, 30, 'her')],
    desc: "Fruit-stall juice bar: he points at his Real Madrid jersey while she laughs next to him, bright daylight.",
    bestFor: ["hero","bw","locket","tv"],
  },
  {
    id: '2026-07-11',
    src: p07_11,
    date: '2026-07-11',
    month: 'july',
    who: 'both',
    orientation: 'landscape',
    focus: '50% 50%',
    faces: [],
    desc: "Blurry, dark close-up of the two of them kissing, soft motion blur, nearly monochrome.",
    bestFor: ["bw","instant","texture"],
  },
  {
    id: '2026-07-26',
    src: p07_26,
    date: '2026-07-26',
    month: 'july',
    who: 'her',
    orientation: 'portrait',
    focus: '50% 40%',
    faces: [f(22, 27, 40, 30, 'her')],
    desc: "Mimus making a heart with her hands over her chin, white wall behind, pink \"today\" tee.",
    bestFor: ["phone","strip","locket","polaroid"],
  },
  {
    id: '2026-08-12',
    src: p08_12,
    date: '2026-08-12',
    month: 'august',
    who: 'her',
    orientation: 'portrait',
    focus: '50% 25%',
    faces: [f(28, 12, 55, 38, 'her')],
    desc: "Close selfie of Mimus, hair down, biting her lip in a magenta top, white wall.",
    bestFor: ["phone","facetime","locket"],
  },
  {
    id: '2026-08-18',
    src: p08_18,
    date: '2026-08-18',
    month: 'august',
    who: 'her',
    orientation: 'portrait',
    focus: '50% 40%',
    faces: [f(20, 28, 48, 24, 'her')],
    desc: "Mimus on a video call with her hands up near her face, blue-and-white kurta, white room.",
    bestFor: ["phone","facetime","strip"],
  },
  {
    id: '2026-09-01',
    src: p09_01,
    date: '2026-09-01',
    month: 'september',
    who: 'her',
    orientation: 'portrait',
    focus: '50% 40%',
    faces: [f(8, 12, 78, 70, 'her')],
    desc: "Extreme close-up of Mimus giving a fierce angry-eyebrow face, orange striped top.",
    bestFor: ["strip","sticker","polaroid"],
  },
  {
    id: '2026-09-09',
    src: p09_09,
    date: '2026-09-09',
    month: 'september',
    who: 'her',
    orientation: 'landscape',
    focus: '60% 30%',
    faces: [f(48, 2, 40, 53, 'her')],
    desc: "Mimus wide-eyed while Pranav hugs her from behind (only his arms, ring and watch in frame), grey hoodie, street tiles.",
    bestFor: ["film","polaroid","strip"],
  },
  {
    id: '2026-09-12',
    src: p09_12,
    date: '2026-09-12',
    month: 'september',
    who: 'both',
    orientation: 'portrait',
    focus: '50% 60%',
    faces: [f(18, 57, 30, 20, 'her'), f(80, 38, 20, 15, 'him')],
    desc: "Snack joint: Mimus sticks her tongue out over a plate of food while Pranav looks at his phone, warm wooden walls.",
    bestFor: ["tall","phone","film","receipt"],
  },
  {
    id: '2026-09-16',
    src: p09_16,
    date: '2026-09-16',
    month: 'september',
    who: 'her',
    orientation: 'portrait',
    focus: '50% 45%',
    faces: [f(38, 36, 30, 24, 'her')],
    desc: "Mimus on a park swing bench, scarf around her neck, side-eye, greenery behind.",
    bestFor: ["film","polaroid","strip"],
  },
  {
    id: '2026-09-26',
    src: p09_26,
    date: '2026-09-26',
    month: 'september',
    who: 'both',
    orientation: 'landscape',
    focus: '50% 45%',
    faces: [f(25, 20, 28, 55, 'him'), f(52, 5, 28, 55, 'her')],
    desc: "Heads together, Pranav scrunching his face and Mimus sticking her tongue out, indoor selfie.",
    bestFor: ["film","strip","locket","polaroid"],
  },
  {
    id: '2026-10-10',
    src: p10_10,
    date: '2026-10-10',
    month: 'october',
    who: 'him',
    orientation: 'portrait',
    focus: '50% 40%',
    faces: [f(2, 30, 28, 24, 'him')],
    desc: "Train-compartment selfie of Pranav with a hand-and-thumb gesture, sideways blue seats.",
    bestFor: ["trip","ticket","sticker"],
  },
  {
    id: '2026-10-12-2',
    src: p10_12_2,
    date: '2026-10-12',
    month: 'october',
    who: 'both',
    orientation: 'portrait',
    focus: '48% 40%',
    faces: [f(40, 29, 16, 14, 'him'), f(55, 31, 14, 14, 'her')],
    desc: "Pranav hugs and kisses Mimus in an orange patterned dress at a cafe counter, neon in the back.",
    bestFor: ["trip","garba","polaroid"],
  },
  {
    id: '2026-10-12-3',
    src: p10_12_3,
    date: '2026-10-12',
    month: 'october',
    who: 'her',
    orientation: 'portrait',
    focus: '35% 45%',
    faces: [f(20, 35, 22, 22, 'her')],
    desc: "Mimus in white kurta by a scooter on a night street, a big red heart balloon behind her.",
    bestFor: ["trip","sticker","polaroid","hero"],
  },
  {
    id: '2026-10-12',
    src: p10_12,
    date: '2026-10-12',
    month: 'october',
    who: 'both',
    orientation: 'portrait',
    focus: '52% 35%',
    faces: [f(44, 22, 14, 13, 'him'), f(58, 31, 12, 12, 'her')],
    desc: "Night street cafe: Pranav in white shirt with a cup kisses Mimus in an orange dress, shop lights.",
    bestFor: ["trip","tall","garba"],
  },
  {
    id: '2026-10-19',
    src: p10_19,
    date: '2026-10-19',
    month: 'october',
    who: 'both',
    orientation: 'portrait',
    focus: '50% 45%',
    faces: [f(12, 35, 42, 40, 'her'), f(44, 12, 40, 48, 'him')],
    desc: "Garba night selfie: Mimus sticks her tongue out, Pranav in a teal kurta with white dupatta, maroon banner behind.",
    bestFor: ["garba","hero","polaroid"],
  },
  {
    id: '2026-10-20',
    src: p10_20,
    date: '2026-10-20',
    month: 'october',
    who: 'both',
    orientation: 'portrait',
    focus: '50% 40%',
    faces: [f(32, 22, 22, 18, 'him'), f(60, 36, 14, 15, 'her')],
    desc: "Garba outfits against a white sheet backdrop: Pranav (teal kurta, white dupatta) hugs Mimus laughing.",
    bestFor: ["garba","hero","tall","polaroid"],
  },
  {
    id: '2026-11-04',
    src: p11_04,
    date: '2026-11-04',
    month: 'november',
    who: 'both',
    orientation: 'portrait',
    focus: '45% 55%',
    faces: [],
    desc: "Bedroom doorway shot, the two stand close, Mimus in a pink kurta, mirror-style framing with a dark wood frame.",
    bestFor: ["diwali","tall"],
  },
  {
    id: '2026-11-12',
    src: p11_12,
    date: '2026-11-12',
    month: 'november',
    who: 'both',
    orientation: 'portrait',
    focus: '50% 35%',
    faces: [f(14, 10, 40, 22, 'him'), f(43, 17, 39, 25, 'her')],
    desc: "Snapchat-style screenshot: Pranav hand up blocking the camera, Mimus pouting beside him; app UI around it.",
    bestFor: ["phone","cd"],
  },
  {
    id: '2026-11-21-2',
    src: p11_21_2,
    date: '2026-11-21',
    month: 'november',
    who: 'both',
    orientation: 'portrait',
    focus: '50% 50%',
    faces: [f(1, 38, 27, 22, 'him'), f(42, 43, 26, 22, 'her')],
    desc: "Pranav kisses Mimus (glasses, strawberry shake) in front of a MS-CIT banner and green turf.",
    bestFor: ["cd","hero","news"],
  },
  {
    id: '2026-11-21',
    src: p11_21,
    date: '2026-11-21',
    month: 'november',
    who: 'both',
    orientation: 'portrait',
    focus: '45% 30%',
    faces: [f(10, 14, 32, 32, 'her'), f(46, 10, 30, 30, 'him')],
    desc: "Close selfie: Pranav kisses Mimus on the cheek, she smiles with a pink shake in hand.",
    bestFor: ["cd","hero","locket","news"],
  },
  {
    id: '2026-11-25-2',
    src: p11_25_2,
    date: '2026-11-25',
    month: 'november',
    who: 'both',
    orientation: 'landscape',
    focus: '50% 40%',
    faces: [f(30, 26, 22, 30, 'her'), f(53, 12, 24, 34, 'him')],
    desc: "Black-and-white selfie, Pranav pouting beside Mimus laughing, white room.",
    bestFor: ["bw","cd","news","tv"],
  },
  {
    id: '2026-11-25',
    src: p11_25,
    date: '2026-11-25',
    month: 'november',
    who: 'both',
    orientation: 'landscape',
    focus: '50% 45%',
    faces: [f(28, 30, 19, 25, 'him'), f(47, 37, 16, 31, 'her')],
    desc: "Black-and-white close shot, Mimus kisses Pranav on the cheek, phone in her hand, white shirt.",
    bestFor: ["bw","cd","news","locket"],
  },
  {
    id: '2026-11-26',
    src: p11_26,
    date: '2026-11-26',
    month: 'november',
    who: 'her',
    orientation: 'portrait',
    focus: '45% 40%',
    faces: [f(24, 30, 22, 23, 'her')],
    desc: "Black-and-white portrait of Mimus in a grocery aisle, glasses, \"Keep It Real\" heart tee.",
    bestFor: ["bw","cd","news","polaroid"],
  },
  {
    id: '2026-11-28-2',
    src: p11_28_2,
    date: '2026-11-28',
    month: 'november',
    who: 'both',
    orientation: 'landscape',
    focus: '55% 45%',
    faces: [f(55, 32, 15, 23, 'him'), f(32, 50, 11, 22, 'her')],
    desc: "Selfie outside a momo shop: Pranav in a blue shirt, Mimus with tongue out and a thumbs-up, prayer flags.",
    bestFor: ["cd","hero","news","trip"],
  },
  {
    id: '2026-11-28-3',
    src: p11_28_3,
    date: '2026-11-28',
    month: 'november',
    who: 'her',
    orientation: 'portrait',
    focus: '45% 45%',
    faces: [f(28, 33, 28, 30, 'her')],
    desc: "Mimus shouting with open mouth inside a blue metal ride, glasses, cream tee with Devanagari print.",
    bestFor: ["cd","strip","sticker"],
  },
  {
    id: '2026-11-28',
    src: p11_28,
    date: '2026-11-28',
    month: 'november',
    who: 'her',
    orientation: 'portrait',
    focus: '65% 72%',
    faces: [f(50, 64, 18, 20, 'her')],
    desc: "A wooden momo stall with prayer flags and marigold garland, Mimus tiny in the window.",
    bestFor: ["cd","tall","news"],
  },
];

export const photosFor = (month: MonthId) => photos.filter((p) => p.month === month);
export const photo = (id: string) => photos.find((p) => p.id === id);
/** photos where both of them appear */
export const couplePhotos = () => photos.filter((p) => p.who === 'both');
/** photos that show only her / only him */
export const herPhotos = () => photos.filter((p) => p.who === 'her');
export const himPhotos = () => photos.filter((p) => p.who === 'him');
export const withTag = (tag: string) => photos.filter((p) => p.bestFor.includes(tag));
