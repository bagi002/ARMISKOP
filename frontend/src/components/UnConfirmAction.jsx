import { useState } from 'react';
import { GameButton } from './ui';


// Potvrda se trazi u samom UI-u umesto kroz sistemski confirm dijalog, koji u
// nekim ugradjenim pregledacima nikada ne prikaze pitanje.
function UnConfirmAction({ label, confirmLabel, question, tone = 'danger', isBusy, onConfirm }) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isConfirming) {
    return (
      <GameButton disabled={isBusy} onClick={() => setIsConfirming(true)} variant={tone}>
        {label}
      </GameButton>
    );
  }

  return (
    <div className="un-confirm">
      <span className="un-confirm-question">{question}</span>
      <GameButton disabled={isBusy} variant={tone} onClick={async () => {
          await onConfirm();
          setIsConfirming(false);
        }}
      >
        {confirmLabel}
      </GameButton>
      <GameButton variant="ghost" disabled={isBusy} onClick={() => setIsConfirming(false)}>
        Odustani
      </GameButton>
    </div>
  );
}

export default UnConfirmAction;
