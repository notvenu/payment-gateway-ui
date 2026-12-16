import { useEffect, useRef } from 'react';
import { usePaymentStore } from '../store/paymentStore';
import { Icon } from './Icon';
import { TransactionHistory } from './TransactionHistory';

/** Side sheet on a native <dialog>: focus trap, Esc, focus returns to the header button. */
export function HistoryDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const open = usePaymentStore((s) => s.historyOpen);
  const setOpen = usePaymentStore((s) => s.setHistoryOpen);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="history-title"
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === ref.current && setOpen(false)}
    >
      <div className="drawer-head">
        <h2 id="history-title">Payment history</h2>
        <button type="button" className="icon-btn" aria-label="Close history" onClick={() => setOpen(false)}>
          <Icon name="x" size={18} />
        </button>
      </div>
      <TransactionHistory />
    </dialog>
  );
}
