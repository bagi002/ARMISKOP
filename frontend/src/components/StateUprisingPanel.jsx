import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import OwnedLink from './multiplayer/OwnedLink';
import { DataTable, GameButton, useConfirm, LoadingState, ErrorState } from './ui';
import { useMultiplayer } from '../context/MultiplayerContext';
import { launchStateUprising } from '../api/simulationUprisingApi';
import useScreenRecord from '../hooks/useScreenRecord';
import { screenRecords } from '../utils/screenRecords';
import { formatPercent, formatPopulation } from '../utils/cityEconomyUi';
import { describeRadiusRule, summarizeTarget } from '../utils/stateUprisingUi';

function buildCityColumns({ simulationId, owned }) {
  return [
    { key: 'name', label: 'Grad', render: (city) => <OwnedLink owned={owned} to={`/simulations/${simulationId}/cities/${city.id}`}>{city.name}</OwnedLink> },
    { key: 'population', label: 'Stanovnici', className: 'numeric', render: (city) => formatPopulation(city.population) },
    { key: 'kinPopulation', label: 'Sunarodnika', className: 'numeric', render: (city) => formatPopulation(city.kinPopulation) },
    { key: 'sharePercent', label: 'Udio nacionalnosti', className: 'numeric', render: (city) => formatPercent(city.sharePercent) },
    { key: 'radius', label: 'Prstenovi', className: 'numeric' }
  ];
}

// Ustanak vlade u egzilu (REQ-SW-220): uslovi, izbor ciljne drzave, gradovi koji ustaju i pokretanje.
function StateUprisingPanel({ simulationId, state }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { ownsCityState } = useMultiplayer();
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.uprising(simulationId, state.id));
  const [error, setError] = useState('');
  const [targetId, setTargetId] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecord(await loadRecord());
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [loadRecord, setRecord]);

  useEffect(() => {
    load();
  }, [load]);

  if (!record) {
    return <section className="panel-card uprising-panel">{error ? <ErrorState message={error} /> : <LoadingState message="Učitavanje…" />}</section>;
  }

  const target = record.targets.find((entry) => String(entry.stateId) === String(targetId)) ?? null;
  const needsApproval = Boolean(record.patron);
  const launch = async () => {
    if (!target) return;
    const approved = await confirm(needsApproval
      ? { title: 'Zatražiti odobrenje ustanka?', message: `Zahtjev se šalje državi ${record.patron.name}. Rat počinje tek nakon odobrenja.`, confirmLabel: 'Traži odobrenje', tone: 'red' }
      : { title: 'Pokrenuti ustanak?', message: `Pokreće se ustanak u državi ${target.name} (${summarizeTarget(target).cityCount} grad(ova)) i automatski počinje rat.`, confirmLabel: 'Pokreni ustanak', tone: 'red' });
    if (!approved) return;
    setIsBusy(true);
    try {
      const result = await launchStateUprising(simulationId, state.id, target.stateId);
      if (result.warId) navigate(`/simulations/${simulationId}/wars/${result.warId}`);
      else await load();
    } catch (launchError) {
      setError(launchError.message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="panel-card uprising-panel">
      <header className="uprising-head">
        <h2>Ustanak</h2>
        <p className="ui-muted">
          {state.name} nema teritoriju i djeluje kao vlada u egzilu. Ustanak izbija istovremeno u svim gradovima države
          jurisdikcije u kojima je više od {record.nationalSharePercent}% stanovnika nacionalnosti {state.name}. Svaki takav grad sa
          kružnom teritorijom oko sebe (veća sto je više sunarodnika) prelazi vama kao okupiran, najveći postaje glavni grad i automatski počinje rat.
        </p>
        <p className="muted-text uprising-rule">Veličina teritorije: {describeRadiusRule(record.radiusRule)}</p>
        <p className="muted-text uprising-rule">
          Jurisdikcija: {record.jurisdiction ? record.jurisdiction.name : 'nema'} — ustanak je moguć samo u ovoj državi.
        </p>
      </header>
      {record.reason ? <p className="form-message uprising-warning">{record.reason}</p> : null}
      {error ? <p className="so-note is-error">{error}</p> : null}

      {record.targets.length > 0 ? (
        <div className="uprising-targets" role="radiogroup" aria-label="Država u kojoj se diže ustanak">
          {record.targets.map((entry) => {
            const summary = summarizeTarget(entry);
            const isSelected = String(entry.stateId) === String(targetId);
            return (
              <button
                key={entry.stateId}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`uprising-target ${isSelected ? 'selected' : ''}`}
                style={{ '--target-color': entry.color ?? '#6b7a74' }}
                onClick={() => setTargetId(String(entry.stateId))}
                disabled={isBusy}
              >
                <strong>{entry.name}</strong>
                <span>{summary.cityCount} grad(ova) · {formatPopulation(summary.population)} stanovnika</span>
              </button>
            );
          })}
        </div>
      ) : null}

      {target ? (
        <DataTable
          className="states-table economy-table uprising-cities"
          label={`Gradovi koji ustaju: ${target.name}`}
          columns={buildCityColumns({ simulationId, owned: ownsCityState(target.stateId ?? target.id) })}
          rows={target.cities}
          emptyTitle="Nema gradova"
          emptyMessage="Izabrana država nema gradova koji ispunjavaju uslov ustanka."
        />
      ) : null}

      <div className="uprising-actions">
        <GameButton variant="danger" onClick={launch} disabled={!record.canLaunch || !target || isBusy}>
          {isBusy ? 'Slanje…' : record.approvalPending ? 'Čeka odobrenje' : needsApproval ? 'Traži odobrenje' : 'Pokreni ustanak'}
        </GameButton>
      </div>

      {record.history.length > 0 ? (
        <div className="uprising-history">
          <h3>Raniji ustanci</h3>
          <ul>
            {record.history.map((entry) => (
              <li key={entry.id}>
                Potez {entry.turnNumber}: {entry.targetName} ({entry.cityCount} grad(ova), {entry.cellCount} ćelija)
                {entry.warId ? <> · <Link to={`/simulations/${simulationId}/wars/${entry.warId}`}>{entry.warName}</Link>{entry.warStatus === 'active' ? ' (u toku)' : ' (završen)'}</> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export default StateUprisingPanel;
