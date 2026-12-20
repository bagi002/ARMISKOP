import { useState } from 'react';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { Dossier, Registry } from '../komanda';
import { DataTable, GameButton } from '../ui';
import KinControlChoice from './KinControlChoice';

const CITY_COLUMNS = [
  { key: 'name', label: 'Grad' },
  { key: 'kinPopulation', label: 'Sunarodnika', align: 'right', render: (city) => formatPopulation(city.kinPopulation) },
  { key: 'sharePercent', label: 'Udio', align: 'right', render: (city) => formatPercent(city.sharePercent) },
  { key: 'radius', label: 'Prstenovi', align: 'right' }
];

// Ustanak koji placa drzava sponzor (REQ-SW-649, REQ-SW-702, REQ-SW-707).
function KinUprisingSection({ record, form, busy, onLaunch, desk = false }) {
  const [targetId, setTargetId] = useState(null);
  const target = record.targets.find((entry) => entry.stateId === targetId) ?? record.targets[0] ?? null;
  // Ustanak vodi vlada u egzilu sa jurisdikcijom nad ciljnom drzavom; bez nje nastaje nova (Issue #272).
  const movement = target?.movementName ? { id: target.movementId, name: target.movementName } : null;
  const missingName = !movement && !form.name.trim();
  const canAfford = Boolean(target) && target.cost <= record.budgets.foreign;

  const launchButton = (
    <GameButton variant="danger" disabled={busy || !target || !canAfford || missingName || Boolean(record.uprisingBlocker)}
        onClick={() => onLaunch(target)}>
        Finansiraj ustanak{target ? ` (${formatEur(target.cost)})` : ''}
      </GameButton>
  );
  const formFields = (
    <>
      {(!desk || target) && !movement ? (
        <>
          <label className="kin-field">
            <span>Naziv nove vlade</span>
            <input type="text" maxLength={80} value={form.name} onChange={(event) => form.setName(event.target.value)} />
          </label>
          <KinControlChoice value={form.control} onChange={form.setControl} disabled={busy} canSwitch={record.sponsorHasPlayer} />
        </>
      ) : null}
      {target && !canAfford ? <p className="kin-shortage">Nedovoljno u kasi Spoljne obaveze ({formatEur(record.budgets.foreign)}).</p> : null}
    </>
  );
  if (desk) {
    const columns = [
      { key: 'name', label: 'Država', rowHeader: true },
      { key: 'cities', label: 'Gradova', numeric: true, render: (entry) => entry.cities.length },
      { key: 'cost', label: 'Trošak', numeric: true, render: (entry) => formatEur(entry.cost) }
    ];
    return (
      <div className="ks-split">
        <Registry title="Države sa mogućim ustankom" columns={columns} rows={record.targets} rowKey="stateId"
          selectedKey={target?.stateId} onSelect={(entry) => setTargetId(entry.stateId)}
          isEmpty={!target} empty={{ title: 'Nema gradova za ustanak', message: record.uprisingBlocker }} />
        <Dossier title={target?.name} color={target?.color} subtitle={movement?.name ?? 'Nova vlada u egzilu'} actions={target ? launchButton : null}>
          {target ? <div className="ks-kin-detail">
            <p>Prag u izabranoj državi je {formatPercent(target.thresholdPercent)}. Veličina ustanka zavisi od broja sunarodnika.</p>
            {record.uprisingBlocker ? <p role="status">{record.uprisingBlocker}</p> : null}
            <DataTable label="Gradovi koji ustaju" columns={CITY_COLUMNS} rows={target.cities} />
            {formFields}
          </div> : null}
        </Dossier>
      </div>
    );
  }

  return (
    <div className="kin-section">
      <p className="ui-muted">
        Ustaju gradovi u kojima je tvoja nacija iznad {formatPercent(record.majorityPercent)} (Red i mir domaćina podiže prag).
        Sto više sunarodnika u gradu, to veća teritorija ustanka. Rat vodi {movement?.name ?? (form.name.trim() || 'nova vlada u egzilu')},
        ne tvoja država; postojeća vlada može odbiti ako je ekstremno slaba i u lošim odnosima sa tobom.
      </p>
      {record.uprisingBlocker ? <p className="ui-muted">{record.uprisingBlocker}</p> : null}
      {record.targets.length === 0 ? <p className="ui-muted">Nijedan grad nema dovoljno tvoje nacije za ustanak.</p> : (
        <div className="uprising-targets" role="radiogroup" aria-label="Država ustanka">
          {record.targets.map((entry) => (
            <button key={entry.stateId} type="button" role="radio" aria-checked={entry.stateId === target?.stateId}
              className={`uprising-target ${entry.stateId === target?.stateId ? 'selected' : ''}`}
              style={{ '--target-color': entry.color ?? 'var(--ui-dim)' }} disabled={busy} onClick={() => setTargetId(entry.stateId)}>
              <strong>{entry.name}</strong>
              <span>{entry.cities.length} grad(ova) · prag {formatPercent(entry.thresholdPercent)} · {formatEur(entry.cost)}</span>
              <span>{entry.movementName ? `vodi ${entry.movementName}` : 'nova vlada u egzilu'}</span>
            </button>
          ))}
        </div>
      )}
      {target ? <DataTable wrapClassName="kin-cities" label={`Gradovi koji ustaju: ${target.name}`} columns={CITY_COLUMNS} rows={target.cities} /> : null}
      {formFields}
      {launchButton}
    </div>
  );
}

export default KinUprisingSection;
