import { useEffect, useState } from 'react';
import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { isAboveThreshold } from '../../utils/kinSupportUi';
import { Dossier, Registry, WorkForm } from '../komanda';
import { DataTable, GameButton } from '../ui';
import KinControlChoice from './KinControlChoice';
import KinMovementList from './KinMovementList';

function buildCityColumns(thresholdPercent) {
  return [
    { key: 'name', label: 'Grad', sortable: true },
    { key: 'population', label: 'Stanovnici', align: 'right', sortable: true, render: (city) => formatPopulation(city.population) },
    { key: 'kinPopulation', label: 'Sunarodnika', align: 'right', sortable: true, render: (city) => formatPopulation(city.kinPopulation) },
    { key: 'sharePercent', label: 'Udio', align: 'right', sortable: true, render: (city) => formatPercent(city.sharePercent) },
    { key: 'uprising', label: 'Ustanak', render: (city) => (isAboveThreshold(city, thresholdPercent) ? 'Može ustati' : '-') }
  ];
}

// Vlada u egzilu (REQ-SW-649, REQ-SW-657, REQ-SW-706, REQ-SW-708): postojeci pokreti, pa osnivanje u tri koraka.
function KinMovementSection({ simulationId, record, form, busy, onFound, onFund, desk = false }) {
  const allHosts = record.hosts ?? [];
  // Jedna vlada u egzilu po drzavi dijaspore (Issue #272): drzava koja vec ima tvoju vladu se ne bira.
  const hosts = allHosts.filter((entry) => !entry.movementName);
  const [amount, setAmount] = useState(String(record.minFund));
  const [mode, setMode] = useState('support');
  const [hostId, setHostId] = useState(null);
  useEffect(() => {
    if (hostId != null && (desk ? allHosts : hosts).some((entry) => entry.stateId === hostId)) return;
    setHostId(hosts[0]?.stateId ?? null);
  }, [allHosts, desk, hosts, hostId]);
  const host = (desk ? allHosts : hosts).find((entry) => entry.stateId === hostId) ?? null;
  const value = Number(amount);
  const validAmount = value >= record.minFund && value <= record.budgets.foreign;

  if (desk) {
    const columns = [
      { key: 'name', label: 'Država dijaspore', rowHeader: true },
      { key: 'kinPopulation', label: 'Sunarodnika', numeric: true, render: (entry) => formatPopulation(entry.kinPopulation) },
      { key: 'movementName', label: 'Vlada', render: (entry) => entry.movementName ?? 'Slobodno' }
    ];
    return (
      <div className="ks-relations-layout">
        <div className="ks-mode" role="group" aria-label="Rad s vladama u egzilu">
          <GameButton aria-pressed={mode === 'support'} onClick={() => setMode('support')}>Finansiranje vlada</GameButton>
          <GameButton aria-pressed={mode === 'found'} onClick={() => setMode('found')}>Osnivanje</GameButton>
        </div>
        {mode === 'support' ? <KinMovementList {...{ simulationId, record, busy, onFund }} desk /> : (
          <div className="ks-split">
            <Registry title="Države dijaspore" columns={columns} rows={allHosts} rowKey="stateId" selectedKey={hostId}
              onSelect={(entry) => setHostId(entry.stateId)} isEmpty={!allHosts.length} />
            <Dossier title="Osnivanje vlade u egzilu" subtitle={host?.name} color={host?.color}>
              <div className="ks-kin-detail">
                <p>Jurisdikcija obuhvata samo izabranu državu dijaspore. Svaka država dijaspore može imati jednu tvoju vladu.</p>
                {host ? <DataTable label="Gradovi dijaspore" columns={buildCityColumns(record.majorityPercent)} rows={host.cities} /> : null}
                <WorkForm submitLabel="Osnuj vladu u egzilu" busy={busy} readOnly={record.foundBlocker}
                  submitError={!host || host.movementName ? 'Izaberi državu bez postojeće vlade.' : !form.name.trim() ? 'Unesi naziv vlade.' : !validAmount ? 'Uplata je izvan dostupnog raspona.' : null}
                  onSubmit={() => onFound(value, host.stateId)}>
                  <label className="kin-field"><span>Naziv</span>
                    <input type="text" maxLength={80} value={form.name} onChange={(event) => form.setName(event.target.value)} />
                  </label>
                  <label className="kin-field"><span>Početna uplata · najmanje {formatEur(record.minFund)}</span>
                    <input type="number" min={record.minFund} step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} />
                  </label>
                  <KinControlChoice value={form.control} onChange={form.setControl} disabled={busy} canSwitch={record.sponsorHasPlayer} />
                </WorkForm>
              </div>
            </Dossier>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="kin-section">
      <KinMovementList simulationId={simulationId} record={record} busy={busy} onFund={onFund} />
      {record.foundBlocker ? <p className="ui-muted">{record.foundBlocker}</p> : (
        <>
          <h4>1. Država dijaspore</h4>
          <p className="ui-muted">
            Nova vlada ima jurisdikciju samo nad ovom državom: porez dijaspore, regrutacija, gerila i ustanak važe samo tu.
            Za svaku državu dijaspore možeš osnovati po jednu vladu u egzilu.
          </p>
          {allHosts.length > 0 && hosts.length === 0 ? <p className="ui-muted">Svaka država dijaspore već ima tvoju vladu u egzilu.</p> : null}
          {allHosts.length === 0 ? <p className="ui-muted">Tvoja nacija ne živi u državi druge titularne nacije.</p> : (
            <div className="uprising-targets" role="radiogroup" aria-label="Država dijaspore">
              {allHosts.map((entry) => (
                <button key={entry.stateId} type="button" role="radio" aria-checked={entry.stateId === hostId} disabled={busy || Boolean(entry.movementName)}
                  title={entry.movementName ? `Već ima vladu u egzilu ${entry.movementName}` : undefined}
                  className={`uprising-target ${entry.stateId === hostId ? 'selected' : ''}`}
                  style={{ '--target-color': entry.color ?? 'var(--ui-dim)' }} onClick={() => setHostId(entry.stateId)}>
                  <strong>{entry.name}</strong>
                  <span>{formatPopulation(entry.kinPopulation)} sunarodnika · {entry.cities.length} grad(ova)</span>
                  {entry.movementName ? <span>vlada: {entry.movementName}</span> : null}
                </button>
              ))}
            </div>
          )}
          {host ? (
            <>
              <h4>2. Gradovi: {host.name}</h4>
              <DataTable wrapClassName="kin-cities" label={`Sunarodnici u državi ${host.name}`} columns={buildCityColumns(record.majorityPercent)}
                rows={host.cities} emptyTitle="Nema gradova" />
            </>
          ) : null}
          <h4>3. Osnivanje</h4>
          <form className="kin-found" onSubmit={(event) => {
            event.preventDefault();
            if (host && validAmount) onFound(value, host.stateId);
          }}>
            <label className="kin-field">
              <span>Naziv</span>
              <input type="text" maxLength={80} value={form.name} onChange={(event) => form.setName(event.target.value)} />
            </label>
            <label className="kin-field">
              <span>Početna uplata (najmanje {formatEur(record.minFund)}, kasa Spoljne obaveze {formatEur(record.budgets.foreign)})</span>
              <input type="number" min={record.minFund} step="1000" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <KinControlChoice value={form.control} onChange={form.setControl} disabled={busy} canSwitch={record.sponsorHasPlayer} />
            <GameButton type="submit" variant="primary" disabled={busy || !host || !form.name.trim() || !validAmount}>
              Osnuj vladu u egzilu
            </GameButton>
          </form>
        </>
      )}
    </div>
  );
}

export default KinMovementSection;
