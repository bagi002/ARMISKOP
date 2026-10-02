import { useState } from 'react';

// Korekcija aktivnog ugovora: ranija uplata, aneks (pomak preostalih serija) i otkaz ostatka (REQ-SW-164, REQ-SW-180).
function ContractActions({ contract, isBusy, onPrepay, onAnnex, onCancel }) {
  const [shiftTurns, setShiftTurns] = useState(1);
  const hasDue = contract.installments.some((installment) => installment.status === 'due');

  return (
    <div className="form-actions procurement-contract-actions">
      <button type="button" className="button secondary" disabled={isBusy || !hasDue} onClick={() => onPrepay(contract, false)}>Uplati sledecu ratu</button>
      <button type="button" className="button secondary" disabled={isBusy || !hasDue} onClick={() => onPrepay(contract, true)}>Uplati sve rate</button>
      <label className="procurement-inline-field">
        Aneks: pomeri preostale serije za
        <select value={shiftTurns} onChange={(event) => setShiftTurns(Number(event.target.value))}>
          {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value} {value === 1 ? 'potez' : 'poteza'}</option>)}
        </select>
      </label>
      <button type="button" className="button ghost" disabled={isBusy} onClick={() => onAnnex(contract, shiftTurns)}>Potpisi aneks</button>
      <button type="button" className="button danger" disabled={isBusy} onClick={() => onCancel(contract)}>Otkazi ostatak</button>
    </div>
  );
}

export default ContractActions;
