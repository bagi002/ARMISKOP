import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useKinSupport from '../../hooks/useKinSupport';
import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';
import { describeController, sumKinAbroad } from '../../utils/kinSupportUi';
import { ErrorState, GameTabPanels, GameTabs, LoadingState, StatTile, useConfirm } from '../ui';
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
function KinSupportPanel({ simulationId, stateId, desk = false }) {
  const groupId = useId();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { record, error, busy, act } = useKinSupport(simulationId, stateId);
  const [tab, setTab] = useState('movement');
  const [typedName, setTypedName] = useState(null);
  const [control, setControl] = useState('ai');

  if (!record) return error ? <ErrorState message={error} /> : <LoadingState message="Učitavanje sunarodnika…" />;
  const name = typedName ?? `${record.nationality?.name ?? 'Sunarodnici'} - vlada u egzilu`;
  const form = { name, setName: setTypedName, control, setControl };
  const movement = record.movements.find((entry) => entry.isExile) ?? record.movements[0] ?? null;
  const exileCount = record.movements.filter((entry) => entry.isExile).length;

  const confirmSwitch = async () => (control !== 'player' ? true : confirm({
    title: 'Preći na novu vladu?',
    message: 'Ti ćeš voditi novu vladu u egzilu, a tvojom sadašnjom državom od sada upravlja njena vlada. Ovo se ne može vratiti.',
    confirmLabel: 'Pređi na novu vladu',
    tone: 'red'
  }));
  const afterCreate = (result) => {
    if (result?.control === 'player' && result.movementStateId) navigate(`/simulations/${simulationId}/states/${result.movementStateId}`);
  };
  const found = async (amount, hostStateId) => {
    if (!(await confirmSwitch())) return;
    afterCreate(await act('government', { name, amount, hostStateId, control }, `Osnovana je vlada u egzilu ${name}.`));
  };
  const fund = (target, amount) => act('funds', { movementStateId: target.id, amount }, `${target.name}: uplaćeno ${formatEur(amount)}.`);
  // Zahtjev stvorenoj drzavi (REQ-SW-912..914): poruka zavisi od njene odluke.
  const request = async (option, action, body, targetLabel) => {
    if (['uprising', 'join_war', 'declare_war'].includes(body.kind)) {
      const approved = await confirm({
        title: `${action.label}?`,
        message: `${option.name}: ${action.label.toLowerCase()}${targetLabel ? ` (${targetLabel})` : ''}. Ako prihvati, rat počinje odmah; odbijanje kvari odnos.`,
        confirmLabel: 'Zatraži', tone: 'red'
      });
      if (!approved) return;
    }
    const result = await act('requests', body, (answer) => (answer?.accepted ? `${option.name} prihvata: ${action.label}.` : `${option.name} odbija. ${answer?.reason ?? ''}`));
    if (result?.accepted && result.warId) navigate(`/simulations/${simulationId}/wars/${result.warId}`);
  };
  const invest = (city, points) => act('birth-share', { cityId: city.id, points }, `${city.name}: povećan je udio tvoje nacije u rođenima.`);
  const launch = async (target) => {
    const approved = await confirm({
      title: 'Finansirati ustanak?',
      message: `${target.name}: ${target.cities.length} grad(ova) za ${formatEur(target.cost)}. Automatski počinje rat ustanika i te države.`,
      confirmLabel: 'Finansiraj ustanak',
      tone: 'red'
    });
    if (!approved || !(target.movementName || (await confirmSwitch()))) return;
    const result = await act('uprising', { targetStateId: target.stateId, name, control }, 'Ustanak je počeo.');
    if (result?.warId) navigate(`/simulations/${simulationId}/wars/${result.warId}`);
  };

  const facts = [
    ['Nacija', record.nationality?.name ?? '—'],
    ['Sunarodnici u inostranstvu', formatPopulation(sumKinAbroad(record.hosts))],
    ['Vlade u egzilu', exileCount],
    ['Spoljne obaveze', formatEur(record.budgets.foreign)],
    ['Infrastruktura', formatEur(record.budgets.infrastructure)]
  ];
  return (
    <div className={desk ? 'ks-kin' : 'kin-support'}>
      {desk ? (
        <dl className="ks-kin-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      ) : <div className="kin-overview">
        <StatTile label="Nacija" value={record.nationality?.name ?? '-'} hint={`${formatPopulation(sumKinAbroad(record.hosts))} van tvoje države`} />
        <StatTile label={exileCount > 1 ? `Vlade u egzilu (${exileCount})` : 'Vlada u egzilu'} value={movement?.name ?? 'Nema'}
          hint={movement ? `${movement.hostName || 'bez jurisdikcije'} · ${describeController(movement.controlledBy)}` : 'Osnuj je u prvom tabu'}
          tone={movement ? 'gold' : 'neutral'} />
        <StatTile label="Spoljne obaveze" value={formatEur(record.budgets.foreign)} hint="egzil, ustanak i rast nacije" />
        <StatTile label="Infrastruktura" value={formatEur(record.budgets.infrastructure)} hint="rast nacije u svojoj državi" />
      </div>}
      <GameTabs tabs={TABS} groupId={groupId} activeKey={tab} onChange={setTab} label="Sunarodnici" />
      <GameTabPanels tabs={TABS} groupId={groupId} activeKey={tab} className={desk ? 'ks-kin-work' : undefined}>
        {tab === 'movement' ? <KinMovementSection desk={desk} simulationId={simulationId} record={record} form={form} busy={busy} onFound={found} onFund={fund} /> : null}
        {tab === 'uprising' ? <KinUprisingSection desk={desk} record={record} form={form} busy={busy} onLaunch={launch} /> : null}
        {tab === 'requests' ? <KinRequestsSection desk={desk} simulationId={simulationId} record={record} busy={busy} onRequest={request} /> : null}
        {tab === 'birth' ? <KinBirthSection desk={desk} record={record} busy={busy} onInvest={invest} /> : null}
      </GameTabPanels>
    </div>
  );
}

export default KinSupportPanel;
