import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { describeController } from '../../utils/kinSupportUi';
import { Dossier, Registry, WorkForm } from '../komanda';
import { Chip, GameButton } from '../ui';

// Postojece vlade u egzilu sponzora: status, jurisdikcija, ko vodi i dopunska uplata (REQ-SW-649, REQ-SW-697, REQ-SW-706).
function KinMovementList({ simulationId, record, busy, onFund, desk = false }) {
  const [amount, setAmount] = useState(String(record.minFund));
  const value = Number(amount);
  const validAmount = value > 0 && value <= record.budgets.foreign;
  const [selectedId, setSelectedId] = useState(null);
  const selected = record.movements.find((movement) => movement.id === selectedId) ?? record.movements[0];
  if (desk) {
    const columns = [
      { key: 'name', label: 'Vlada', rowHeader: true },
      { key: 'hostName', label: 'Jurisdikcija', render: (movement) => movement.hostName || '—' },
      { key: 'isExile', label: 'Stanje', render: (movement) => movement.isExile ? 'U egzilu' : 'Drži teritoriju' }
    ];
    return (
      <div className="ks-split">
        <Registry title="Vlade koje finansiraš" columns={columns} rows={record.movements}
          selectedKey={selected?.id} onSelect={(movement) => setSelectedId(movement.id)}
          isEmpty={!selected} empty={{ title: 'Nema osnovanih vlada', message: 'Otvori Osnivanje da izabereš državu dijaspore.' }} />
        <Dossier title={selected?.name} subtitle={selected?.hostName || 'Bez države dijaspore'} score={selected ? formatEur(selected.budget) : null} scoreNote="Budžet vlade">
          {selected ? (
            <div className="ks-kin-detail">
              <p>{selected.isExile ? 'U egzilu' : 'Drži teritoriju'} · {describeController(selected.controlledBy)}</p>
              <Link to={`/simulations/${simulationId}/states/${selected.id}`}>Otvori državu</Link>
              <WorkForm busy={busy} submitLabel="Uplati vladi" submitError={validAmount ? null : 'Uplata mora biti pozitivna i u okviru dostupne kase.'}
                onSubmit={() => onFund(selected, value)}>
                <label className="kin-field"><span>Uplata (EUR)</span>
                  <input type="number" min="1" step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} />
                </label>
              </WorkForm>
            </div>
          ) : null}
        </Dossier>
      </div>
    );
  }
  if (!selected) return null;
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
