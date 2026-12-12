import type { Ref } from 'react';

import s from './intro.module.css';
import { PAPER_CREAM, cssUrl } from './textures';

/** Corner flourish (top-left), mirrored into the other three corners. Units of a 1000 × 700 card. */
function Corner({ uid }: { uid: string }) {
  return (
    <g fill="none" stroke={`url(#${uid}-cgold)`} strokeWidth="1.7" strokeLinecap="round">
      <path d="M40 168V88c0-26 22-48 48-48h80" />
      <path d="M168 40c10 0 17 6 15 13-2 6-10 6-11 .5" />
      <path d="M40 168c0 10 6 17 13 15 6-2 6-10 .5-11" />
      <path d="M54 118c0-36 28-64 64-64" strokeWidth="1.05" />
      <path d="M66 66c10-3 18 2 19 10-9 1-16-3-19-10z" fill={`url(#${uid}-cgold)`} stroke="none" />
      <path d="M71 71c-3 10 2 18 10 19 1-9-3-16-10-19z" fill={`url(#${uid}-cgold)`} stroke="none" opacity="0.8" />
      <circle cx="58" cy="58" r="3.4" fill={`url(#${uid}-cgold)`} stroke="none" />
    </g>
  );
}

const HEART =
  'M0 5.2C-1.3 3.7-7.4-.6-7.4-4.9c0-2.7 2-4.4 4.2-4.4 1.6 0 2.7.8 3.2 2 .5-1.2 1.6-2 3.2-2 2.2 0 4.2 1.7 4.2 4.4 0 4.3-6.1 8.6-7.4 10.1z';

export default function InvitationCard({
  uid,
  lead,
  title,
  date,
  foot,
  shadeRef,
  titleRef,
}: {
  uid: string;
  lead: string;
  title: string;
  date: string;
  foot: string;
  shadeRef?: Ref<HTMLDivElement>;
  titleRef?: Ref<HTMLParagraphElement>;
}) {
  return (
    <div className={s.cardInner}>
      <div className={s.cardPaper} style={{ backgroundImage: cssUrl(PAPER_CREAM) }} />
      <svg className={s.cardFrame} viewBox="0 0 1000 700" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-cgold`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="700">
            <stop offset="0" stopColor="#9a7034" />
            <stop offset="0.25" stopColor="#d9b46e" />
            <stop offset="0.4" stopColor="#f1dcae" />
            <stop offset="0.6" stopColor="#b98c45" />
            <stop offset="0.8" stopColor="#e1bf7c" />
            <stop offset="1" stopColor="#8c6429" />
          </linearGradient>
        </defs>
        <rect x="22" y="22" width="956" height="656" fill="none" stroke={`url(#${uid}-cgold)`} strokeWidth="2.2" />
        <rect x="30" y="30" width="940" height="640" fill="none" stroke={`url(#${uid}-cgold)`} strokeWidth="0.9" opacity="0.75" />
        <Corner uid={uid} />
        <g transform="translate(1000 0) scale(-1 1)">
          <Corner uid={uid} />
        </g>
        <g transform="translate(0 700) scale(1 -1)">
          <Corner uid={uid} />
        </g>
        <g transform="translate(1000 700) scale(-1 -1)">
          <Corner uid={uid} />
        </g>
      </svg>
      <div className={s.cardBody}>
        <p className={s.cardLead}>{lead}</p>
        <p ref={titleRef} className={s.cardTitle}>
          {title}
        </p>
        <div className={s.cardRule} aria-hidden="true">
          <span />
          <svg viewBox="-9 -11 18 18">
            <path d={HEART} fill="#ff2e88" />
          </svg>
          <span />
        </div>
        <p className={s.cardDate}>{date}</p>
        <p className={s.cardFoot}>{foot}</p>
      </div>
      <div ref={shadeRef} className={s.cardShade} />
    </div>
  );
}
