import BattleRulesPanel from './BattleRulesPanel';
import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';
import WarCard from './WarCard';
import WarEditorModal from './WarEditorModal';
import WarMetricTiles from './WarMetricTiles';
import { formatPoints, formatTerritory } from '../utils/simulationWarsUi';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';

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

function SimulationWarsView({ snapshot, visibleWars, controls, modal, actions }) {
  const { simulation, metrics, participantOptions } = snapshot;
  const canCreateWar = participantOptions.length >= 2;

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulation.id} activeItem="wars" />
      <div className="simulation-main-content">
        <PageHero
          title="Ratovi i bitke"
          crumbs={buildSimulationCrumbs(simulation.id, simulation.name, 'wars')}
          description="Komandni pregled svih sukoba u simulaciji. Bitke nastaju kada se jedinice zaracenih drzava sretnu na mapi; otvori rat da bi pratio bitke i potpisivao mir."
          titleAction={
            <button type="button" className="button primary" onClick={actions.openCreate} disabled={!canCreateWar}>
              Kreiraj rat
            </button>
          }
        />

        <WarMetricTiles
          ariaLabel="Metrike ratova"
          tiles={[
            { label: 'Aktivni ratovi', value: metrics.activeWars, hint: `${metrics.totalWars} ukupno`, tone: 'active' },
            { label: 'Aktivne bitke', value: metrics.activeBattles, hint: 'U svim ratovima', tone: 'attacker' },
            {
              label: 'Ukupni gubici',
              value: formatPoints(metrics.totalLostQuantity),
              hint: 'Komada naoruzanja',
              tone: 'danger'
            },
            {
              label: 'Pomerena teritorija',
              value: formatTerritory(metrics.totalTerritoryMoved),
              hint: 'Zbir zavrsenih bitaka',
              tone: 'neutral'
            }
          ]}
        />

        <section className="panel-card wars-overview-card">
          <div className="wars-tabs" role="tablist" aria-label="Status rata">
            <button
              type="button"
              role="tab"
              aria-selected={controls.activeTab === 'active'}
              className={controls.activeTab === 'active' ? 'active' : ''}
              onClick={() => actions.setActiveTab('active')}
            >
              Aktivni ratovi <span>{metrics.activeWars}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={controls.activeTab === 'completed'}
              className={controls.activeTab === 'completed' ? 'active' : ''}
              onClick={() => actions.setActiveTab('completed')}
            >
              Zavrseni ratovi <span>{metrics.completedWars}</span>
            </button>
          </div>

          <div className="wars-toolbar">
            <label>
              Pretraga
              <input
                type="search"
                value={controls.searchTerm}
                onChange={(event) => actions.setSearchTerm(event.target.value)}
                placeholder="Naziv rata, strane ili ucesnika"
              />
            </label>
            <label>
              Sortiranje
              <select
                value={`${controls.sortKey}:${controls.sortDirection}`}
                onChange={(event) => actions.setSort(event.target.value)}
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {visibleWars.length ? (
            <div className="wars-list">
              {visibleWars.map((war) => (
                <WarCard key={war.id} war={war} simulationId={simulation.id} />
              ))}
            </div>
          ) : (
            <div className="wars-empty-state">
              <strong>Nema {controls.activeTab === 'active' ? 'aktivnih' : 'zavrsenih'} ratova za izabrani prikaz.</strong>
              <span>
                {controls.searchTerm
                  ? 'Promeni pojam pretrage.'
                  : canCreateWar
                    ? 'Novi rat mozes dodati akcijom u zaglavlju.'
                    : 'Za rat su potrebne najmanje dve drzave ili konfederacije u simulaciji.'}
              </span>
            </div>
          )}
        </section>

        <BattleRulesPanel simulationId={simulation.id} />
      </div>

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
