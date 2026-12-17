import { useState } from 'react';
import { usePaymentStore } from '../store/paymentStore';
import { formatDate, formatMoney, shortId } from '../utils/format';

type Filter = 'all' | 'success' | 'failed';
const FILTERS: [Filter, string][] = [['all', 'All'], ['success', 'Succeeded'], ['failed', 'Failed']];

export function TransactionHistory() {
  const history = usePaymentStore((s) => s.history);
  const select = usePaymentStore((s) => s.select);
  const [filter, setFilter] = useState<Filter>('all');
  const shown = history.filter((t) => filter === 'all' || (filter === 'success' ? t.status === 'success' : t.status !== 'success' && t.status !== 'processing'));

  return (
    <div className="history">
      {history.length === 0 ? (
        <p className="muted">No payments yet</p>
      ) : (
        <>
        {history.length > 1 && (
          <div className="filters" role="group" aria-label="Filter payments">
            {FILTERS.map(([f, label]) => (
              <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}</button>
            ))}
          </div>
        )}
        {shown.length === 0 && <p className="muted">No {filter === 'success' ? 'succeeded' : 'failed'} payments</p>}
        <ul>
          {shown.map((t) => (
            <li key={t.id}>
              <button type="button" className="history-row" onClick={() => select(t.id)}>
                <span className="mono id">{shortId(t.id)}</span>
                <span className="amount">{formatMoney(t.amount, t.currency)}</span>
                <span className={`state state-${t.status}`}>{t.status}</span>
                <time className="mono" dateTime={t.updatedAt}>{formatDate(t.updatedAt)}</time>
              </button>
            </li>
          ))}
        </ul>
        </>
      )}
    </div>
  );
}
