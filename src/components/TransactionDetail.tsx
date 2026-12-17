import { useEffect, useRef } from 'react';
import { usePaymentStore } from '../store/paymentStore';
import { formatDate, formatMoney } from '../utils/format';

/** Native <dialog>: focus trap, Esc to close, and focus returns to the row. */
export function TransactionDetail() {
  const ref = useRef<HTMLDialogElement>(null);
  const selectedId = usePaymentStore((s) => s.selectedId);
  const tx = usePaymentStore((s) => s.history.find((t) => t.id === s.selectedId));
  const select = usePaymentStore((s) => s.select);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (selectedId && tx && !d.open) d.showModal();
    if (!selectedId && d.open) d.close();
  }, [selectedId, tx]);

  const rows: [string, string][] = tx
    ? [
        ['Transaction ID', tx.id],
        ['Amount', formatMoney(tx.amount, tx.currency)],
        ['Status', tx.status],
        ['Card', `${tx.cardType.toUpperCase()} •••• ${tx.last4}`],
        ['Cardholder', tx.cardholderName],
        ['Attempts', `${tx.attempts} of 3`],
        ...(tx.failureReason ? ([['Reason', tx.failureReason]] as [string, string][]) : []),
        ...(tx.gatewayRef ? ([['Reference', tx.gatewayRef]] as [string, string][]) : []),
        ['Created', formatDate(tx.createdAt)],
        ['Last updated', formatDate(tx.updatedAt)],
      ]
    : [];

  return (
    <dialog ref={ref} onClose={() => select(null)} aria-labelledby="detail-title">
      <h2 id="detail-title">Transaction details</h2>
      <dl className="slip-rows">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={k === 'Transaction ID' ? 'mono' : undefined}>{v}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="secondary" onClick={() => select(null)}>Close</button>
    </dialog>
  );
}
