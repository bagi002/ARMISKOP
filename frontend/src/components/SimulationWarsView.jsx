import BattleRulesPanel from './BattleRulesPanel';
import WarCard from './WarCard';
import WarEditorModal from './WarEditorModal';
import WarMetricTiles from './WarMetricTiles';
import { formatPoints, formatTerritory } from '../utils/simulationWarsUi';
import { buildWarHubTabs, summarizeWarHub } from '../utils/warHubUi';
import { EmptyState, GameButton, GamePanel, GameTabs, SectionHeader } from './ui';

const sortOptions = [
  { value: 'start:desc', label: 'Najnoviji pocetak' },
  { value: 'start:asc', label: 'Najstariji pocetak' },
  { value: 'name:asc', label: 'Naziv A-Z' },
  { value: 'name:desc', label: 'Naziv Z-A' },
  { value: 'duration:desc', label: 'Najduze trajanje' },
  { value: 'participants:desc', label: 'Najvise ucesnika' },
  { value: 'battles:desc', label: 'Najvise bitaka' },
  { value: 'losses:desc', label: 'Najveci gubici' }
];

const EMPTY_TITLES = Object.freeze({ active: 'Nema aktivnih ratova', peace: 'Nema pregovora o miru u toku', completed: 'Nema zavrsenih ratova' });
const MINE_TABS = [{ key: 'all', label: 'Svi ratovi' }, { key: 'mine', label: 'Moji ratovi' }];

// Ratna soba / ratni hub (REQ-SW-590, REQ-SW-610): pokazatelji kao StatTile, tabovi Aktivni / Mir u toku / Istorija,
// svi ratovi kao podrazumijevani prikaz, a u modu sa sjedistima i filter "Moji ratovi"; kartice ratova sa oznakom pregovora.
function SimulationWarsView({ snapshot, visibleWars, scopedWars = snapshot.wars, playerId = null, controls, modal, actions }) {
  const { simulation, metrics, participantOptions } = snapshot;
  const hub = summarizeWarHub(scopedWars);
  const mine = controls.mineOnly;
  const canCreateWar = participantOptions.length >= 2;
  const emptyMessage = controls.searchTerm
    ? 'Promijeni pojam pretrage.'
    : mine ? 'Tvoje drzave ovdje nemaju ratova. Ostale ratove vidis pod "Svi ratovi".'
    : controls.activeTab === 'peace' ? 'Ponudu mira otvara dugme "Ponudi mir" u ratnoj sobi.'
      : canCreateWar ? 'Novi rat mozes dodati dugmetom "Kreiraj rat".' : 'Za rat su potrebne najmanje dvije drzave ili konfederacije.';

  return (
    <div className="dossier-page wars-page" data-tour="page-wars">
      <SectionHeader eyebrow={`${simulation.name} · Ratna soba`} title="Ratovi i bitke" as="h1"
        description="Bitke nastaju kada se jedinice zaracenih drzava sretnu na mapi; otvori rat da pratis bitke i potpisujes mir."
        actions={<GameButton variant="primary" onClick={actions.openCreate} disabled={!canCreateWar}>Kreiraj rat</GameButton>} />

      <WarMetricTiles
        ariaLabel="Metrike ratova"
        tiles={[
          { label: mine ? 'Moji aktivni ratovi' : 'Aktivni ratovi', value: hub.activeWars, hint: `${scopedWars.length} ukupno`, tone: 'active' },
          { label: 'Mir u toku', value: hub.peaceWars, hint: 'Otvoreni pregovori', tone: 'success' },
          { label: 'Aktivne bitke', value: hub.activeBattles, hint: mine ? 'U mojim ratovima' : 'U svim ratovima', tone: 'attacker' },
          { label: 'Gubici', value: formatPoints(hub.totalLostQuantity), hint: 'Komada naoruzanja', tone: 'danger' },
          ...(mine ? [] : [{ label: 'Pomjerena teritorija', value: formatTerritory(metrics.totalTerritoryMoved), hint: 'Zbir zavrsenih bitaka', tone: 'neutral' }])
        ]}
      />

      <GamePanel chamfered={false} className="wars-overview-card">
        <div className="dossier-tabs">
          <GameTabs asFilter tabs={buildWarHubTabs(scopedWars)} activeKey={controls.activeTab} onChange={actions.setActiveTab} label="Status rata" />
          {controls.usesSeats ? (
            <GameTabs asFilter tabs={MINE_TABS} activeKey={mine ? 'mine' : 'all'} onChange={(key) => actions.setMineOnly(key === 'mine')} label="Koji ratovi" />
          ) : null}
        </div>
        <div className="dossier-toolbar">
          <input type="search" className="dossier-search" value={controls.searchTerm} aria-label="Pretraga ratova"
            onChange={(event) => actions.setSearchTerm(event.target.value)} placeholder="Naziv rata, strane ili ucesnika" />
          <select className="dossier-select" aria-label="Sortiranje" value={`${controls.sortKey}:${controls.sortDirection}`}
            onChange={(event) => actions.setSort(event.target.value)}>
            {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        {visibleWars.length ? (
          <div className="wars-list">
            {visibleWars.map((war) => <WarCard key={war.id} war={war} simulationId={simulation.id} playerId={playerId} />)}
          </div>
        ) : (
          <EmptyState title={EMPTY_TITLES[controls.activeTab] ?? 'Nema ratova'} message={emptyMessage} />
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
