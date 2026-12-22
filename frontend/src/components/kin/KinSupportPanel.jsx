import { useId, useState } from 'react';
import useKinActions from '../../hooks/useKinActions';
import useKinSupport from '../../hooks/useKinSupport';
import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';
import { describeController, sumKinAbroad } from '../../utils/kinSupportUi';
import { ErrorState, GameTabPanels, GameTabs, LoadingState, StatTile } from '../ui';
import KinBirthSection from './KinBirthSection';
import KinMovementSection from './KinMovementSection';
import KinRequestsSection from './KinRequestsSection';
import KinUprisingSection from './KinUprisingSection';

const TABS = Object.freeze([
  { key: 'movement', label: 'Vlada u egzilu', hint: 'Osnivanje, jurisdikcija, ko vodi i uplate.' },
  { key: 'uprising', label: 'Ustanak', hint: 'Finansiran ustanak u državi jurisdikcije.' },
  { key: 'requests', label: 'Zahtjevi', hint: 'Traži od država koje si stvorio ustanak, rat, savez ili promjenu politike.' },
  { key: 'birth', label: 'Rast nacije', hint: 'Udio tvoje nacije u rođenima tuđih gradova.' }
]);

// Sunarodnici u drugim drzavama (REQ-SW-649, REQ-SW-650, REQ-SW-706, REQ-SW-708, REQ-SW-914): pregled pa tabovi.
// Komandni sto isti sadržaj ima u dosijeu države (KinStateSection, REQ-SW-1364).
function KinSupportPanel({ simulationId, stateId }) {
  const groupId = useId();
  const kin = useKinSupport(simulationId, stateId);
  const { record, error, busy } = kin;
  const { form, found, fund, request, invest, launch } = useKinActions(simulationId, kin);
  const [tab, setTab] = useState('movement');

  if (!record) return error ? <ErrorState message={error} /> : <LoadingState message="Učitavanje sunarodnika…" />;
  const movement = record.movements.find((entry) => entry.isExile) ?? record.movements[0] ?? null;
  const exileCount = record.movements.filter((entry) => entry.isExile).length;
  return (
    <div className="kin-support">
      <div className="kin-overview">
        <StatTile label="Nacija" value={record.nationality?.name ?? '-'} hint={`${formatPopulation(sumKinAbroad(record.hosts))} van tvoje države`} />
        <StatTile label={exileCount > 1 ? `Vlade u egzilu (${exileCount})` : 'Vlada u egzilu'} value={movement?.name ?? 'Nema'}
          hint={movement ? `${movement.hostName || 'bez jurisdikcije'} · ${describeController(movement.controlledBy)}` : 'Osnuj je u prvom tabu'}
          tone={movement ? 'gold' : 'neutral'} />
        <StatTile label="Spoljne obaveze" value={formatEur(record.budgets.foreign)} hint="egzil, ustanak i rast nacije" />
        <StatTile label="Infrastruktura" value={formatEur(record.budgets.infrastructure)} hint="rast nacije u svojoj državi" />
      </div>
      <GameTabs tabs={TABS} groupId={groupId} activeKey={tab} onChange={setTab} label="Sunarodnici" />
      <GameTabPanels tabs={TABS} groupId={groupId} activeKey={tab}>
        {tab === 'movement' ? <KinMovementSection simulationId={simulationId} record={record} form={form} busy={busy} onFound={found} onFund={fund} /> : null}
        {tab === 'uprising' ? <KinUprisingSection record={record} form={form} busy={busy} onLaunch={launch} /> : null}
        {tab === 'requests' ? <KinRequestsSection simulationId={simulationId} record={record} busy={busy} onRequest={request} /> : null}
        {tab === 'birth' ? <KinBirthSection record={record} busy={busy} onInvest={invest} /> : null}
      </GameTabPanels>
    </div>
  );
}

export default KinSupportPanel;
