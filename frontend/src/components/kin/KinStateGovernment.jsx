import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { describeController, isAboveThreshold } from '../../utils/kinSupportUi';
import { WorkForm } from '../komanda';
import { DataTable } from '../ui';
import KinControlChoice from './KinControlChoice';

function buildCityColumns(thresholdPercent) {
  return [
    { key: 'name', label: 'Grad', sortable: true },
    { key: 'population', label: 'Stanovnici', numeric: true, sortable: true, render: (city) => formatPopulation(city.population) },
    { key: 'kinPopulation', label: 'Sunarodnika', numeric: true, sortable: true, render: (city) => formatPopulation(city.kinPopulation) },
    { key: 'sharePercent', label: 'Udio', numeric: true, sortable: true, render: (city) => formatPercent(city.sharePercent) },
    { key: 'uprising', label: 'Ustanak', render: (city) => (isAboveThreshold(city, thresholdPercent) ? 'Može ustati' : '—') }
  ];
}

function FundForm({ simulationId, movement, record, busy, onFund }) {
  const [amount, setAmount] = useState(String(record.minFund));
  const value = Number(amount);
  const isValid = value > 0 && value <= record.budgets.foreign;
  return (
    <section className="ks-section-stack">
      <h3><Link to={`/simulations/${simulationId}/states/${movement.id}`}>{movement.name}</Link></h3>
      <p>
        {movement.isExile ? 'U egzilu' : 'Drži teritoriju'} · {describeController(movement.controlledBy)} · Jurisdikcija: {movement.hostName || 'bez države dijaspore'}
        {' · '}Budžet vlade {formatEur(movement.budget)}
      </p>
      <WorkForm busy={busy} submitLabel="Uplati vladi" submitError={isValid ? null : 'Uplata mora biti pozitivna i u okviru dostupne kase.'}
        onSubmit={() => onFund(movement, value)}>
        <label className="kin-field"><span>Uplata (EUR)</span>
          <input type="number" min="1" step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </label>
      </WorkForm>
    </section>
  );
}

function FoundForm({ host, record, form, busy, onFound }) {
  const [amount, setAmount] = useState(String(record.minFund));
  const value = Number(amount);
  const isValid = value >= record.minFund && value <= record.budgets.foreign;
  const problem = !form.name.trim() ? 'Unesi naziv vlade.' : !isValid ? 'Uplata je izvan dostupnog raspona.' : null;
  return (
    <WorkForm submitLabel="Osnuj vladu u egzilu" busy={busy} readOnly={record.foundBlocker} submitError={problem} onSubmit={() => onFound(value, host.stateId)}>
      <label className="kin-field"><span>Naziv</span>
        <input type="text" maxLength={80} value={form.name} onChange={(event) => form.setName(event.target.value)} />
      </label>
      <label className="kin-field"><span>Početna uplata · najmanje {formatEur(record.minFund)}</span>
        <input type="number" min={record.minFund} step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      <KinControlChoice value={form.control} onChange={form.setControl} disabled={busy} canSwitch={record.sponsorHasPlayer} />
    </WorkForm>
  );
}

// Vlada u egzilu iz dosijea države dijaspore (REQ-SW-649, REQ-SW-706, REQ-SW-1364): finansiranje postojeće ili osnivanje nove.
function KinStateGovernment({ simulationId, stateName, kin, record, form, busy, onFound, onFund }) {
  const { host, movements } = kin;
  const canFound = host && !host.movementName;
  return (
    <>
      {movements.map((movement) => <FundForm key={movement.id} {...{ simulationId, movement, record, busy, onFund }} />)}
      {canFound ? (
        <>
          <p>Nova vlada ima jurisdikciju samo nad ovom državom. Svaka država dijaspore može imati jednu tvoju vladu.</p>
          <FoundForm {...{ host, record, form, busy, onFound }} />
        </>
      ) : null}
      {!host && !movements.length ? <p>Ovdje ne možeš osnovati vladu u egzilu: {stateName} nema pripadnika tvoje nacije ili joj je to titularna nacija.</p> : null}
      {host ? <DataTable label="Gradovi dijaspore" columns={buildCityColumns(record.majorityPercent)} rows={host.cities} /> : null}
    </>
  );
}

export default KinStateGovernment;
