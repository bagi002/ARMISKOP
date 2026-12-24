import WarRegistryDesk from './war/WarRegistryDesk';
import { WAR_SORT_OPTIONS } from '../utils/warDeskUi';
import BattleRulesPanel from './BattleRulesPanel';
import WarCard from './WarCard';
import WarEditorModal from './WarEditorModal';
import WarDeclarationModal from './war/declaration/WarDeclarationModal';
import WarMetricTiles from './WarMetricTiles';
import { formatPoints, formatTerritory } from '../utils/simulationWarsUi';
import { buildWarHubTabs, summarizeWarHub } from '../utils/warHubUi';
import { describeEmptyWarList, resolveWarListHeading } from '../utils/warScreenUi';
import { EmptyState, GameButton, GamePanel, GameTabs, LockedAction, ScopeSwitch } from './ui';

// Spisak ratova u varijanti Štab (REQ-SW-590, REQ-SW-610, REQ-SW-958): naslov bez imena partije (ono je u HUD-u),
// sažetak, filter statusa Aktivni / Mir u toku / Istorija sa brojem (?tab=, i /wars?tab=peace sa Središta),
// u SP/MP i Svi / Moji, pretraga i redoslijed, kartice ratova u glavnom panelu i pravila bitaka ispod.
function SimulationWarsView({ snapshot, visibleWars, scopedWars = snapshot.wars, playerId = null, declaring = null, threatsStateId = null, desk = false, controls, modal, actions }) {
  const { simulation, metrics, participantOptions } = snapshot;
  const hub = summarizeWarHub(scopedWars);
  const mine = controls.mineOnly;
  const canCreateWar = participantOptions.length >= 2;
  const heading = resolveWarListHeading({ mineOnly: mine });
  const empty = describeEmptyWarList({ activeTab: controls.activeTab, searchTerm: controls.searchTerm, mineOnly: mine, canCreateWar, createLabel: declaring ? 'Objavi rat' : undefined });
  const mineCount = scopedWars.filter((war) => war.isMine).length;
  const createAction = declaring?.blocker ? <LockedAction size="medium" reason={declaring.blocker}>Objavi rat</LockedAction> : (
    <GameButton variant="primary" onClick={actions.openCreate} disabled={!canCreateWar}>{declaring ? 'Objavi rat' : 'Kreiraj rat'}</GameButton>
  );

  // Igrač objavljuje rat iz ugla svoje države (REQ-SW-1392); GM zadržava obrazac sa dvije strane.
  const editor = declaring ? (modal.isOpen ? (
    <WarDeclarationModal simulationId={simulation.id} ownId={declaring.stateId} participantOptions={participantOptions} onClose={actions.closeCreate} />
  ) : null) : (
      <WarEditorModal
        isOpen={modal.isOpen}
        participantOptions={participantOptions}
        isSaving={modal.isSaving}
        errorMessage={modal.error}
        onClose={actions.closeCreate}
        onSubmit={actions.createWar}
      />
  );
  if (desk) return (
    <>
      <WarRegistryDesk snapshot={snapshot} scopedWars={scopedWars} visibleWars={visibleWars} controls={controls} actions={actions}
        playerId={playerId} title={heading.title} empty={empty} threatsStateId={threatsStateId} createAction={createAction} />
      {editor}
    </>
  );

  return (
    <div className="war-list-page" data-tour="page-wars">
      <header className="war-list-head">
        <div className="war-list-title">
          <span className="ui-eyebrow">Ratna soba</span>
          <h1 className="ui-title">{heading.title}</h1>
          <p className="ui-muted">{heading.description}</p>
        </div>
        <div className="war-list-actions">{createAction}</div>
      </header>

      <WarMetricTiles
        className="war-list-tiles"
        ariaLabel="Sažetak ratova"
        tiles={[
          { label: mine ? 'Moji aktivni ratovi' : 'Aktivni ratovi', value: hub.activeWars, hint: `${scopedWars.length} ukupno`, tone: 'danger' },
          { label: 'Mir u toku', value: hub.peaceWars, hint: 'otvoreni pregovori', tone: 'success' },
          { label: 'Bitke u toku', value: hub.activeBattles, hint: mine ? 'u mojim ratovima' : 'u svim ratovima', tone: 'attacker' },
          { label: 'Gubici', value: formatPoints(hub.totalLostQuantity), hint: 'komada naoružanja', tone: 'neutral' },
          ...(mine ? [] : [{ label: 'Pomjerena teritorija', value: formatTerritory(metrics.totalTerritoryMoved), hint: 'zbir završenih bitaka', tone: 'neutral' }])
        ]}
      />

      <GamePanel main className="war-list-panel">
        <div className="war-list-filters">
          <GameTabs asFilter tabs={buildWarHubTabs(scopedWars)} activeKey={controls.activeTab} onChange={actions.setActiveTab} label="Status rata" />
          {controls.usesSeats ? (
            <ScopeSwitch label="Opseg ratova" mineOnly={mine} onChange={actions.setMineOnly}
              mineCount={mineCount} allCount={snapshot.wars.length} />
          ) : null}
        </div>
        <div className="war-list-toolbar">
          <input type="search" className="dossier-search" value={controls.searchTerm} aria-label="Pretraga ratova"
            onChange={(event) => actions.setSearchTerm(event.target.value)} placeholder="Naziv rata, strane ili učesnika" />
          <select className="dossier-select" aria-label="Redoslijed" value={`${controls.sortKey}:${controls.sortDirection}`}
            onChange={(event) => actions.setSort(event.target.value)}>
            {WAR_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        {visibleWars.length ? (
          <div className="wars-list">
            {visibleWars.map((war) => <WarCard key={war.id} war={war} simulationId={simulation.id} playerId={playerId} />)}
          </div>
        ) : (
          <EmptyState title={empty.title} message={empty.message}
            action={controls.activeTab === 'active' && !mine && !controls.searchTerm && canCreateWar ? createAction : null} />
        )}
      </GamePanel>

      <BattleRulesPanel simulationId={simulation.id} />

      {editor}
    </div>
  );
}

export default SimulationWarsView;
