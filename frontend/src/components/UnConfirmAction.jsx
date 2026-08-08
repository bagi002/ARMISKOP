import { useState } from 'react';

// Potvrda se trazi u samom UI-u umesto kroz sistemski confirm dijalog, koji u
// nekim ugradjenim pregledacima nikada ne prikaze pitanje.
function UnConfirmAction({ label, confirmLabel, question, tone = 'danger', isBusy, onConfirm }) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isConfirming) {
    return (
      <button type="button" className={`button ${tone}`} disabled={isBusy} onClick={() => setIsConfirming(true)}>
        {label}
      </button>
    );
  }

  return (
    <div className="un-confirm">
      <span className="un-confirm-question">{question}</span>
      <button
        type="button"
        className={`button ${tone}`}
        disabled={isBusy}
        onClick={async () => {
          await onConfirm();
          setIsConfirming(false);
        }}
      >
        {confirmLabel}
      </button>
      <button type="button" className="button ghost" disabled={isBusy} onClick={() => setIsConfirming(false)}>
        Odustani
      </button>
    </div>
  );
}

export default UnConfirmAction;
