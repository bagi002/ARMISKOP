import { useCallback, useEffect, useState } from 'react';
import { DataTable, GameButton, LoadingState, ErrorState } from './ui';
import { fetchStateGuerrilla, setStateGuerrilla } from '../api/simulationGuerrillaApi';
import { resolveUnitTypeLabel } from '../../../shared/weapons/unitFormationPolicy.js';

function formatPoints(value) {
  return Math.round(Number(value) || 0).toLocaleString('sr-RS');
}

function buildUnitColumns({ canUse, isBusy, onToggle }) {
  return [
    { key: 'name', label: 'Jedinica' },
    { key: 'armyName', label: 'Vojska' },
    { key: 'unitType', label: 'Tip', render: (unit) => resolveUnitTypeLabel(unit.unitType) ?? 'Bez tipa' },
    { key: 'cell', label: 'Na mapi', render: (unit) => (unit.cell === null ? 'Ne' : 'Da') },
    {
      key: 'isGuerrilla',
      label: 'Gerila',
      render: (unit) => (
        <GameButton variant={unit.isGuerrilla ? 'primary' : 'ghost'} disabled={isBusy || (!canUse && !unit.isGuerrilla)}
          onClick={() => onToggle([unit.id], !unit.isGuerrilla)}>
          {unit.isGuerrilla ? 'Gerila' : 'Van mape'}
        </GameButton>
      )
    }
  ];
}

function describeClash(clash) {
  const winner = clash.winner === 'guerrilla' ? 'gerila je odbila napad' : `${clash.hostName} je potisnuo gerilu`;
  return `Potez ${clash.turnNumber}: okrsaj sa ${clash.hostName} — ${winner}. Snaga gerile ${formatPoints(clash.guerrillaStrength)},`
    + ` domacina ${formatPoints(clash.hostStrength)}; gubici gerile ${Math.round(clash.guerrillaLossPercent)}%, domacina ${Math.round(clash.hostLossPercent)}%.`;
}

// Gerila vlade u egzilu (REQ-SW-698, REQ-SW-699): jurisdikcija, oznaka po jedinici i okrsaji bez rata.
function StateGuerrillaPanel({ simulationId, state }) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecord(await fetchStateGuerrilla(simulationId, state.id));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, state.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!record) {
    return <section className="panel-card guerrilla-panel">{error ? <ErrorState message={error} /> : <LoadingState message="Ucitavanje..." />}</section>;
  }

  const toggle = async (groupIds, enabled) => {
    if (!groupIds.length) return;
    setIsBusy(true);
    try {
      await setStateGuerrilla(simulationId, state.id, groupIds, enabled);
      await load();
    } catch (toggleError) {
      setError(toggleError.message);
    } finally {
      setIsBusy(false);
    }
  };
  const pending = record.units.filter((unit) => !unit.isGuerrilla).map((unit) => unit.id);

  return (
    <section className="panel-card guerrilla-panel">
      <header className="uprising-head">
        <h2>Gerila</h2>
        <p className="ui-muted">
          {record.jurisdiction
            ? `Jurisdikcija: ${record.jurisdiction.name}. Porez dijaspore, regrutacija i ustanak vaze samo za gradove ove drzave.`
            : 'Vlada nema jurisdikciju.'}
          {' '}Gerilske jedinice stoje i krecu se po teritoriji drzave jurisdikcije (i drzava koje daju pravo prolaza). U bitku ulaze
          samo kada se nadju na istoj celiji sa jedinicom domacina; bez rata to je okrsaj, a gerila ima prednost zasjede.
          Jedinica koja nije gerila ostaje van mape. Sa ustankom sve jedinice postaju regularne.
        </p>
      </header>
      {record.reason ? <p className="form-message uprising-warning">{record.reason}</p> : null}
      {error ? <p className="so-note is-error">{error}</p> : null}
      <DataTable
        className="states-table economy-table guerrilla-units"
        label="Jedinice vlade u egzilu"
        columns={buildUnitColumns({ canUse: record.canUse, isBusy, onToggle: toggle })}
        rows={record.units}
        emptyTitle="Nema jedinica"
        emptyMessage="Vlada jos nema kopnenih jedinica. Prvo regrutuj vojsku iz dijaspore."
      />
      <div className="uprising-actions">
        <GameButton variant="primary" onClick={() => toggle(pending, true)} disabled={!record.canUse || isBusy || pending.length === 0}>
          Sve u gerilu
        </GameButton>
      </div>
      {record.clashes.length > 0 ? (
        <div className="uprising-history">
          <h3>Okrsaji</h3>
          <ul>{record.clashes.map((clash) => <li key={clash.id}>{describeClash(clash)}</li>)}</ul>
        </div>
      ) : null}
    </section>
  );
}

export default StateGuerrillaPanel;
