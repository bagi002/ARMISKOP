import MarketWeaponModal from './MarketWeaponModal';
import PageHero from './PageHero';
import SimulationMarketTable from './SimulationMarketTable';
import SimulationSidebar from './SimulationSidebar';
import { createEmptyMarketWeaponDraft, marketWeaponCategoryOptions } from '../utils/simulationMarketUi';

function SimulationMarketView({
  simulation,
  simulationId,
  weapons,
  totalWeaponCount,
  searchTerm,
  categoryFilter,
  sortConfig,
  isCreateModalOpen,
  isSaving,
  modalError,
  onSearchChange,
  onCategoryFilterChange,
  onSortChange,
  onOpenCreate,
  onCloseCreate,
  onCreateSubmit
}) {
  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="market" />

      <div className="simulation-main-content">
        <PageHero
          title={`${simulation.name} - Vojni market`}
          description="Katalog dostupnog naoruzanja sa datumom postavljanja i parametrima."
          titleAction={
            <button type="button" className="button primary" onClick={onOpenCreate}>
              Kreiraj naoruzanje
            </button>
          }
        />

        <section className="panel-card market-overview-card">
          <div className="market-toolbar">
            <label className="market-search-label">
              Pretraga kataloga
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Pretrazi po nazivu ili kategoriji"
              />
            </label>
            <label className="market-filter-label">
              Kategorija
              <select value={categoryFilter} onChange={(event) => onCategoryFilterChange(event.target.value)}>
                <option value="all">Sve kategorije</option>
                {marketWeaponCategoryOptions.map((categoryOption) => (
                  <option key={categoryOption.value} value={categoryOption.value}>
                    {categoryOption.label}
                  </option>
                ))}
              </select>
            </label>
            <p className="muted-text market-result-count">
              Prikazano: {weapons.length} / {totalWeaponCount}
            </p>
          </div>

          <SimulationMarketTable weapons={weapons} sortConfig={sortConfig} onSortChange={onSortChange} />
        </section>
      </div>

      <MarketWeaponModal
        isOpen={isCreateModalOpen}
        initialDraft={createEmptyMarketWeaponDraft()}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseCreate}
        onSubmit={onCreateSubmit}
      />
    </div>
  );
}

export default SimulationMarketView;
