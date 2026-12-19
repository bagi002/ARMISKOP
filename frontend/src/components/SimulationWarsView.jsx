import BattleRulesPanel from './BattleRulesPanel';
import WarCard from './WarCard';
import WarEditorModal from './WarEditorModal';
import WarMetricTiles from './WarMetricTiles';
import { formatPoints, formatTerritory } from '../utils/simulationWarsUi';
import { buildWarHubTabs, summarizeWarHub } from '../utils/warHubUi';
import { describeEmptyWarList, resolveWarListHeading } from '../utils/warScreenUi';
import { EmptyState, GameButton, GamePanel, GameTabs } from './ui';

const sortOptions = [
  { value: 'start:desc', label: 'Najnoviji početak' },
  { value: 'start:asc', label: 'Najstariji početak' },
  { value: 'name:asc', label: 'Naziv A–Z' },
  { value: 'name:desc', label: 'Naziv Z–A' },
  { value: 'duration:desc', label: 'Najduže trajanje' },
  { value: 'participants:desc', label: 'Najviše učesnika' },
  { value: 'battles:desc', label: 'Najviše bitaka' },
  { value: 'losses:desc', label: 'Najveći gubici' }
];

function buildMineTabs(allCount, mineCount) {
  return [{ key: 'all', label: 'Svi', badge: allCount }, { key: 'mine', label: 'Moji', badge: mineCount }];
}

// Spisak ratova u varijanti Štab (REQ-SW-590, REQ-SW-610, REQ-SW-958): naslov bez imena partije (ono je u HUD-u),
// sažetak, filter statusa Aktivni / Mir u toku / Istorija sa brojem (?tab=, i /wars?tab=peace sa Središta),
// u SP/MP i Svi / Moji, pretraga i redoslijed, kartice ratova u glavnom panelu i pravila bitaka ispod.
function SimulationWarsView({ snapshot, visibleWars, scopedWars = snapshot.wars, playerId = null, controls, modal, actions }) {
  const { simulation, metrics, participantOptions } = snapshot;
  const hub = summarizeWarHub(scopedWars);
  const mine = controls.mineOnly;
  const canCreateWar = participantOptions.length >= 2;
  const heading = resolveWarListHeading({ mineOnly: mine });
  const empty = describeEmptyWarList({ activeTab: controls.activeTab, searchTerm: controls.searchTerm, mineOnly: mine, canCreateWar });
  const mineCount = scopedWars.filter((war) => war.isMine).length;
  const createAction = <GameButton variant="primary" onClick={actions.openCreate} disabled={!canCreateWar}>Kreiraj rat</GameButton>;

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
            <GameTabs asFilter tabs={buildMineTabs(snapshot.wars.length, mineCount)} activeKey={mine ? 'mine' : 'all'}
              onChange={(key) => actions.setMineOnly(key === 'mine')} label="Koji ratovi" />
          ) : null}
        </div>
        <div className="war-list-toolbar">
          <input type="search" className="dossier-search" value={controls.searchTerm} aria-label="Pretraga ratova"
            onChange={(event) => actions.setSearchTerm(event.target.value)} placeholder="Naziv rata, strane ili učesnika" />
          <select className="dossier-select" aria-label="Redoslijed" value={`${controls.sortKey}:${controls.sortDirection}`}
            onChange={(event) => actions.setSort(event.target.value)}>
            {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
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

      <WarEditorModal
        isOpen={modal.isOpen}
        participantOptions={participantOptions}
        isSaving={modal.isSaving}
        errorMessage={modal.error}
        onClose={actions.closeCreate}
        onSubmit={actions.createWar}
      />
    </div>
  );
}

export default SimulationWarsView;
