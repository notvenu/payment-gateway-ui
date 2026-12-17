import { useEffect } from 'react';
import { MERCHANT } from '../config';
import { formatMoney } from '../utils/format';

export const INTRO_MS = 2200;

/** Plays once per browser session. Skipped for reduced motion, and with ?nointro (handy for reviewers and tests). */
export const shouldPlayIntro = (): boolean =>
  !matchMedia('(prefers-reduced-motion: reduce)').matches &&
  !new URLSearchParams(location.search).has('nointro') &&
  !sessionStorage.getItem('intro-seen');

/** Card feeds into a terminal slot, the invoice slip prints, the curtain lifts. Any key or click skips. */
export function Intro({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    sessionStorage.setItem('intro-seen', '1');
    const t = setTimeout(onDone, INTRO_MS);
    window.addEventListener('keydown', onDone);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onDone);
    };
  }, [onDone]);

  return (
    <div className="intro" role="status" onClick={onDone}>
      <span className="sr-only">Loading checkout</span>
      <div className="intro-stage" aria-hidden="true">
        <div className="intro-brand">
          <span className="logo-mark">{MERCHANT.initials}</span>
          {MERCHANT.name}
        </div>
        <div className="intro-feed">
          <div className="intro-card">
            <span className="chip" />
            <span className="intro-lines" />
          </div>
        </div>
        <div className="intro-slot" />
        <div className="intro-slip">
          <span className="mono">{MERCHANT.invoice}</span>
          <span className="intro-amount">
            {formatMoney(Number(MERCHANT.amount), 'INR')}
          </span>
        </div>
      </div>
    </div>
  );
}
