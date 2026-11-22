import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { GameButton } from '../ui';

// Osnivanje i finansiranje vlade u egzilu (REQ-SW-649, REQ-SW-657): bira se drzava dijaspore.
function KinMovementSection({ simulationId, record, name, onNameChange, busy, onFound, onFund }) {
  const hosts = record.hosts ?? [];
  const [amount, setAmount] = useState(String(record.minFund));
  const [hostId, setHostId] = useState(null);
  useEffect(() => {
    if (hostId != null && hosts.some((entry) => entry.stateId === hostId)) return;
    setHostId(hosts[0]?.stateId ?? null);
  }, [hosts, hostId]);
  const host = hosts.find((entry) => entry.stateId === hostId) ?? null;
  const value = Number(amount);
  const validAmount = value > 0 && value <= record.budgets.foreign;

  return (
    <div className="kin-section">
      <h4>Vlada u egzilu</h4>
      <p className="ui-muted">
        Nova drzava bez teritorije, tvoje nacionalnosti, kojom ti upravljas. Biras drzavu u kojoj zivi tvoja nacija
        (ne smije biti tvoja titularna). Novac ide iz kase Spoljne obaveze ({formatEur(record.budgets.foreign)}).
      </p>
      <label className="kin-field">
        <span>Iznos (EUR)</span>
        <input type="number" min="1" step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      {record.movements.length ? (
        <ul className="kin-list">
          {record.movements.map((movement) => (
            <li key={movement.id}>
              <Link to={`/simulations/${simulationId}/states/${movement.id}`}>{movement.name}</Link>
              <span className="ui-muted">{movement.isExile ? 'u egzilu' : 'drzi teritoriju'} · budzet {formatEur(movement.budget)}</span>
              <GameButton size="small" disabled={busy || !validAmount} onClick={() => onFund(movement, value)}>Uplati</GameButton>
            </li>
          ))}
        </ul>
      ) : null}
      {record.foundBlocker ? <p className="ui-muted">{record.foundBlocker}</p> : (
        <>
          {hosts.length === 0 ? (
            <p className="ui-muted">Nema drzave sa tvojom nacionalnoscu koja nije tvoja titularna nacija.</p>
          ) : (
            <div className="uprising-targets" role="radiogroup" aria-label="Drzava dijaspore za vladu u egzilu">
              {hosts.map((entry) => (
                <button
                  key={entry.stateId}
                  type="button"
                  role="radio"
                  aria-checked={entry.stateId === hostId}
                  className={`uprising-target ${entry.stateId === hostId ? 'selected' : ''}`}
                  style={{ '--target-color': entry.color ?? 'var(--ui-dim)' }}
                  disabled={busy}
                  onClick={() => setHostId(entry.stateId)}
                >
                  <strong>{entry.name}</strong>
                  <span>
                    {formatPopulation(entry.kinPopulation)} tvoje nacije · {entry.cities.length} grad(ova)
                  </span>
                </button>
              ))}
            </div>
          )}
          {host ? (
            <ul className="kin-list">
              {host.cities.map((city) => (
                <li key={city.id}>
                  <strong>{city.name}</strong>
                  <span className="ui-muted">
                    {formatPopulation(city.population)} stanovnika · tvoja nacija {formatPercent(city.sharePercent)}
                    ({formatPopulation(city.kinPopulation)})
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <form
            className="kin-row"
            onSubmit={(event) => {
              event.preventDefault();
              if (!host) return;
              onFound(value, host.stateId);
            }}
          >
            <label className="kin-field">
              <span>Naziv</span>
              <input type="text" maxLength={80} value={name} onChange={(event) => onNameChange(event.target.value)} />
            </label>
            <GameButton
              type="submit"
              variant="primary"
              disabled={busy || !host || !name.trim() || !validAmount || value < record.minFund}
            >
              Osnuj i finansiraj
            </GameButton>
            <span className="ui-muted">najmanje {formatEur(record.minFund)}</span>
          </form>
        </>
      )}
    </div>
  );
}

export default KinMovementSection;
