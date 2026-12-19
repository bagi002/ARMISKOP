import { useState } from 'react';
import { GameButton } from '../ui';


// Korekcija aktivnog ugovora: ranija uplata, aneks (pomak preostalih serija) i otkaz ostatka (REQ-SW-164, REQ-SW-180).
function ContractActions({ contract, isBusy, onPrepay, onAnnex, onCancel }) {
  const [shiftTurns, setShiftTurns] = useState(1);
  const hasDue = contract.installments.some((installment) => installment.status === 'due');

  return (
    <div className="co-actions procurement-contract-actions">
      <GameButton disabled={isBusy || !hasDue} onClick={() => onPrepay(contract, false)}>Uplati sljedeću ratu</GameButton>
      <GameButton disabled={isBusy || !hasDue} onClick={() => onPrepay(contract, true)}>Uplati sve rate</GameButton>
      <label className="procurement-inline-field">
        Aneks: pomjeri preostale serije za
        <select value={shiftTurns} onChange={(event) => setShiftTurns(Number(event.target.value))}>
          {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value} {value === 1 ? 'potez' : 'poteza'}</option>)}
        </select>
      </label>
      <GameButton variant="ghost" disabled={isBusy} onClick={() => onAnnex(contract, shiftTurns)}>Potpiši aneks</GameButton>
      <GameButton variant="danger" disabled={isBusy} onClick={() => onCancel(contract)}>Otkazi ostatak</GameButton>
    </div>
  );
}

export default ContractActions;
