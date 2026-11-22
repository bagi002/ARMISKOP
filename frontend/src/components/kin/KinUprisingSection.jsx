import { useState } from 'react';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { GameButton } from '../ui';

// Ustanak koji placa drzava sponzor (REQ-SW-649).
function KinUprisingSection({ record, name, busy, onLaunch }) {
  const [targetId, setTargetId] = useState(null);
  const target = record.targets.find((entry) => entry.stateId === targetId) ?? null;
  const missingName = !record.activeMovement && !name.trim();
  const canAfford = Boolean(target) && target.cost <= record.budgets.foreign;

  return (
    <div className="kin-section">
      <h4>Finansiran ustanak</h4>
      <p className="ui-muted">
        Ustaju gradovi u kojima je tvoja nacionalnost vecina (preko {formatPercent(record.majorityPercent)}; Red i mir
        domacina podize prag). Rat vodi {record.activeMovement?.name ?? (name.trim() || 'nova vlada u egzilu')}, a ne tvoja
        drzava. Cijeli iznos ide ustanicima kao budzet.
      </p>
      {record.uprisingBlocker ? <p className="ui-muted">{record.uprisingBlocker}</p> : null}
      {record.targets.length === 0 ? <p className="ui-muted">Nigdje nisi vecina u gradu druge titularne nacije.</p> : (
        <div className="uprising-targets" role="radiogroup" aria-label="Drzava u kojoj se finansira ustanak">
          {record.targets.map((entry) => (
            <button key={entry.stateId} type="button" role="radio" aria-checked={entry.stateId === targetId}
              className={`uprising-target ${entry.stateId === targetId ? 'selected' : ''}`}
              style={{ '--target-color': entry.color ?? 'var(--ui-dim)' }} disabled={busy} onClick={() => setTargetId(entry.stateId)}>
              <strong>{entry.name}</strong>
              <span>{entry.cities.length} grad(ova) · prag {formatPercent(entry.thresholdPercent)} · {formatEur(entry.cost)}</span>
            </button>
          ))}
        </div>
      )}
      {target ? (
        <ul className="kin-list">
          {target.cities.map((city) => (
            <li key={city.id}>
              <strong>{city.name}</strong>
              <span className="ui-muted">{formatPopulation(city.population)} stanovnika · tvoja nacija {formatPercent(city.sharePercent)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {target && !canAfford ? <p className="kin-shortage">Nedovoljno u kasi Spoljne obaveze.</p> : null}
      <GameButton variant="danger" disabled={busy || !canAfford || missingName || Boolean(record.uprisingBlocker)} onClick={() => onLaunch(target)}>
        Finansiraj ustanak
      </GameButton>
    </div>
  );
}

export default KinUprisingSection;
