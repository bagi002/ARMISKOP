import { useEffect, useRef } from 'react';
import { restoreRegistryRow } from '../../utils/restoreRegistryRow';
import { useLocation, useSearchParams } from 'react-router-dom';
import BattleRulesPanel from '../BattleRulesPanel';
import WarParticipantChips from '../WarParticipantChips';
import { ModuleBar } from '../komanda';
import { Chip, EmptyState, GameButton, GameTabs, ScopeSwitch } from '../ui';
import { withReturnPath } from '../../utils/cityReturnPath';
import { formatWarDate } from '../../utils/simulationWarsUi';
import { THREATS_TAB, buildWarHubTabs, describeWarPeace } from '../../utils/warHubUi';
import { describeWarStatus } from '../../utils/warScreenUi';
import ThreatsBoard from './ThreatsBoard';
import { WAR_SORT_OPTIONS, warRegistryDestination } from '../../utils/warDeskUi';

function formatSides(war) {
  return [war.sideA?.name ?? war.sideAName, war.sideB?.name ?? war.sideBName];
}

function WarRegistryRow({ war, playerId, selected, onSelect }) {
  const status = describeWarStatus(war);
  const awaiting = describeWarPeace(war, playerId)?.awaitingMe;
  return (
    <li>
      <button type="button" className="ks-war-row" data-war-id={war.id} aria-pressed={selected} onClick={() => onSelect(war.id)}>
        <span className="ks-war-row-title">{war.name}</span>
        <Chip tone={status.tone}>{status.label}</Chip>
        <span className="ks-war-row-sides">{formatSides(war).join(' / ')}</span>
        <span className={awaiting ? 'ks-tone-warn' : 'ks-tone-quiet'}>{awaiting ? 'Čeka tvoj odgovor' : `${war.activeBattleCount ?? 0} bitaka u toku`}</span>
      </button>
    </li>
  );
}

function WarRegistrySelection({ war, simulationId, playerId, returnTo, activeTab, usesSeats }) {
  if (!war) return <p className="ks-tone-quiet">Izaberi rat iz registra.</p>;
  const status = describeWarStatus(war);
  const peace = describeWarPeace(war, playerId);
  const action = warRegistryDestination(war, playerId, simulationId);
  const details = activeTab === 'peace' && usesSeats && !peace?.awaitingMe
    ? { to: `/simulations/${simulationId}/wars/${war.id}?tab=negotiations`, label: 'Otvori pregovore' } : action;
  const [sideA, sideB] = formatSides(war);
  return (
    <>
      <div className="ks-war-selection-head">
        <h2>{war.name}</h2>
        <Chip tone={status.tone}>{status.label}</Chip>
      </div>
      {status.hint ? <p>{status.hint}</p> : null}
      {peace ? <p className={peace.awaitingMe ? 'ks-tone-warn' : 'ks-tone-quiet'}>{peace.awaitingMe ? 'Čeka tvoj odgovor' : peace.label}</p> : null}
      <dl className="ks-war-selection-facts">
        <div><dt>{war.status === 'completed' ? 'Završetak' : 'Početak'}</dt><dd>{war.status === 'completed' ? formatWarDate(war.endYear, war.endMonth) : formatWarDate(war.startYear, war.startMonth)}</dd></div>
        <div><dt>Bitke</dt><dd>{war.activeBattleCount ?? 0} u toku · {war.completedBattleCount ?? 0} završenih</dd></div>
      </dl>
      <div className="ks-war-selection-actions">
        <GameButton size="small" variant="primary" to={withReturnPath(details.to, returnTo)}>{details.label}</GameButton>
        {war.activeBattleCount > 0 ? <GameButton size="small" to={withReturnPath(`/simulations/${simulationId}/wars/${war.id}?tab=battles`, returnTo)}>Bitke u toku</GameButton> : null}
      </div>
      <section className="ks-war-side"><h3>{sideA}</h3><WarParticipantChips participants={war.sideA?.participants ?? []} /></section>
      <section className="ks-war-side"><h3>{sideB}</h3><WarParticipantChips participants={war.sideB?.participants ?? []} /></section>
    </>
  );
}

function WarRegistryDesk({ snapshot, scopedWars, visibleWars, controls, actions, playerId, title, empty, createAction, threatsStateId = null }) {
  const [params, setParams] = useSearchParams();
  const { pathname } = useLocation();
  const registry = useRef(null);
  const selected = visibleWars.find((war) => String(war.id) === params.get('war'))
    ?? visibleWars.find((war) => describeWarPeace(war, playerId)?.awaitingMe) ?? visibleWars[0];
  const selectedId = selected?.id;
  const requested = params.get('war');
  useEffect(() => {
    if (String(selectedId) !== requested) return;
    const row = registry.current?.querySelector(`[data-war-id="${selectedId}"]`);
    restoreRegistryRow(row);
  }, [requested, selectedId]);
  const back = new URLSearchParams(params);
  if (selected) back.set('war', selected.id);
  const select = (id) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('war', id);
    return next;
  }, { replace: true });
  const tabs = buildWarHubTabs(scopedWars).map((tab) => ({ ...tab, label: tab.key === 'completed' ? 'Arhiva' : tab.label }));
  const showsThreats = threatsStateId !== null && controls.activeTab === THREATS_TAB;
  if (threatsStateId !== null) tabs.push({ key: THREATS_TAB, label: 'Prijetnje' });
  // Prazan registar nudi jednu radnju: vrati spisak ili pokaži prijetnje (REQ-SW-1443).
  const threatsAction = threatsStateId === null ? null : <GameButton size="small" onClick={() => actions.setActiveTab(THREATS_TAB)}>Vidi prijetnje</GameButton>;
  const emptyAction = controls.searchTerm.trim() ? <GameButton size="small" onClick={() => actions.setSearchTerm('')}>Očisti pretragu</GameButton> : threatsAction;
  const mineCount = snapshot.wars.reduce((count, war) => count + Number(controls.ownsWar(war)), 0);
  return (
    <div className="ks-wars-page" data-tour="page-wars">
      <ModuleBar title={title} tabs={<GameTabs asFilter tabs={tabs} activeKey={controls.activeTab} onChange={actions.setActiveTab} label="Status rata" />}>
        {controls.usesSeats && !showsThreats ? <ScopeSwitch label="Opseg ratova" mineOnly={controls.mineOnly} onChange={actions.setMineOnly}
          mineCount={mineCount} allCount={snapshot.wars.length} /> : null}
        {createAction}
      </ModuleBar>
      {showsThreats ? <ThreatsBoard key={threatsStateId} simulationId={snapshot.simulation.id} stateId={threatsStateId} returnTo={`${pathname}?${new URLSearchParams({ tab: THREATS_TAB })}`} /> : <div className="ks-war-register-work">
        <section className="ks-plate ks-war-register" aria-label="Registar ratova">
          <div className="ks-war-register-tools">
            <input type="search" value={controls.searchTerm} aria-label="Pretraga ratova" placeholder="Naziv rata, strane ili učesnika"
              onChange={(event) => actions.setSearchTerm(event.target.value)} />
            <select aria-label="Redoslijed ratova" value={`${controls.sortKey}:${controls.sortDirection}`} onChange={(event) => actions.setSort(event.target.value)}>
              {WAR_SORT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div ref={registry} className="ks-scroll ks-war-register-body">
            {visibleWars.length ? (
              <ul className="ks-war-rows">
                {visibleWars.map((war) => <WarRegistryRow key={war.id} war={war} playerId={playerId} selected={selected?.id === war.id} onSelect={select} />)}
              </ul>
            ) : <EmptyState title={empty.title} message={empty.message} action={emptyAction} />}
            <details className="ks-war-rules">
              <summary>Pravila bitaka</summary>
              <BattleRulesPanel simulationId={snapshot.simulation.id} />
            </details>
          </div>
        </section>
        <aside className="ks-plate ks-scroll ks-war-selection" aria-label="Izabrani rat">
          <WarRegistrySelection war={selected} simulationId={snapshot.simulation.id} playerId={playerId}
            returnTo={`${pathname}?${back}`} activeTab={controls.activeTab} usesSeats={controls.usesSeats} />
        </aside>
      </div>}
    </div>
  );
}

export default WarRegistryDesk;
