import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeController } from '../../utils/kinSupportUi';
import { Chip, GameButton } from '../ui';

// Postojece vlade u egzilu sponzora: status, jurisdikcija, ko vodi i dopunska uplata (REQ-SW-649, REQ-SW-697, REQ-SW-706).
function KinMovementList({ simulationId, record, busy, onFund }) {
  const [amount, setAmount] = useState(String(record.minFund));
  const value = Number(amount);
  const validAmount = value > 0 && value <= record.budgets.foreign;
  if (!record.movements.length) return null;
  return (
    <div className="kin-movements">
      {record.movements.map((movement) => (
        <article key={movement.id} className="kin-movement">
          <header>
            <Link to={`/simulations/${simulationId}/states/${movement.id}`}><strong>{movement.name}</strong></Link>
            <Chip tone={movement.isExile ? 'gold' : 'green'}>{movement.isExile ? 'U egzilu' : 'Drži teritoriju'}</Chip>
            <Chip>{describeController(movement.controlledBy)}</Chip>
          </header>
          <p className="ui-muted">
            Jurisdikcija: {movement.hostName || 'bez države dijaspore'} · budžet {formatEur(movement.budget)}
          </p>
          <div className="kin-row">
            <label className="kin-field">
              <span>Uplata (EUR)</span>
              <input type="number" min="1" step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <GameButton size="small" disabled={busy || !validAmount} onClick={() => onFund(movement, value)}>Uplati</GameButton>
          </div>
        </article>
      ))}
    </div>
  );
}

export default KinMovementList;
