import type { CardType } from '../types';
import { digitsOnly } from '../utils/card';

interface Props {
  number: string;
  name: string;
  expiry: string;
  cardType: CardType | null;
  reading?: boolean; // processing: a scan band reads the card
}

const BRAND: Record<CardType, string> = { visa: 'Visa', mastercard: 'Mastercard', amex: 'Amex' };

/** Fill the unfilled positions with bullets, keeping the brand's grouping. */
function mask(number: string, type: CardType | null): string {
  const d = digitsOnly(number);
  const groups = type === 'amex' ? [4, 6, 5] : [4, 4, 4, 4];
  let i = 0;
  return groups
    .map((g) => {
      const part = d.slice(i, i + g).padEnd(g, '•');
      i += g;
      return part;
    })
    .join(' ');
}

export function CardPreview({ number, name, expiry, cardType, reading }: Props) {
  return (
    <div className={`card-preview card-${cardType ?? 'unknown'}${reading ? ' reading' : ''}`} aria-hidden="true">
      <span className="scan" />
      <div className="card-top">
        <span className="chip" />
        <span className="card-brand">{cardType ? BRAND[cardType] : 'Card'}</span>
      </div>
      <div className="card-number">{mask(number, cardType)}</div>
      <div className="card-bottom">
        <div>
          <small>Cardholder</small>
          <div className="card-name">{name.trim() || 'Your name'}</div>
        </div>
        <div>
          <small>Expires</small>
          <div className="card-exp">{expiry || 'MM/YY'}</div>
        </div>
      </div>
    </div>
  );
}
