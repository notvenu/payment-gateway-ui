import { usePaymentStore } from '../store/paymentStore';
import { formatDate, formatMoney, shortId } from '../utils/format';

export function TransactionHistory() {
  const history = usePaymentStore((s) => s.history);
  const select = usePaymentStore((s) => s.select);

  return (
    <section aria-labelledby="history-title" className="history">
      <h2 id="history-title">Transaction history</h2>
      {history.length === 0 ? (
        <p className="muted">No payments yet</p>
      ) : (
        <ul>
          {history.map((t) => (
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
      )}
    </section>
  );
}
