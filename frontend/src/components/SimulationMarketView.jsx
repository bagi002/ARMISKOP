import MarketWeaponModal from './MarketWeaponModal';
import PageHero from './PageHero';
import SimulationMarketBotPanel from './SimulationMarketBotPanel';
import SimulationMarketTable from './SimulationMarketTable';
import SimulationMarketWithdrawnTable from './SimulationMarketWithdrawnTable';
import SimulationSidebar from './SimulationSidebar';
import { createEmptyMarketWeaponDraft, marketWeaponCategoryOptions } from '../utils/simulationMarketUi';

function SimulationMarketView({
  simulation,
  simulationId,
  weapons,
  withdrawnWeapons,
  totalWeaponCount,
  totalWithdrawnCount,
  searchTerm,
  categoryFilter,
  sortConfig,
  isCreateModalOpen,
  isSaving,
  modalError,
  withdrawingWeaponId,
  withdrawError,
  withdrawMessage,
  isUpdatingMarketBot,
  isRefreshingMarketBot,
  marketBotError,
  marketBotMessage,
  onSearchChange,
  onCategoryFilterChange,
  onSortChange,
  onOpenCreate,
  onCloseCreate,
  onCreateSubmit,
  onMarketBotToggle,
  onMarketBotRefresh,
  onWithdraw
}) {
  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="market" />

      <div className="simulation-main-content">
        <PageHero
          title={`${simulation.name} - Vojni market`}
          description="Katalog aktivnog i povucenog naoruzanja sa in-game datumima (mesec/godina)."
          titleAction={
            <button type="button" className="button primary" onClick={onOpenCreate}>
              Kreiraj naoruzanje
            </button>
          }
        />

        <SimulationMarketBotPanel
          marketBot={simulation.marketBot}
          isUpdating={isUpdatingMarketBot}
          isRefreshing={isRefreshingMarketBot}
          errorMessage={marketBotError}
          successMessage={marketBotMessage}
          onToggle={onMarketBotToggle}
          onRefresh={onMarketBotRefresh}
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

          {withdrawError ? <p className="form-message error">{withdrawError}</p> : null}
          {withdrawMessage ? <p className="form-message success">{withdrawMessage}</p> : null}

          <SimulationMarketTable
            weapons={weapons}
            sortConfig={sortConfig}
            onSortChange={onSortChange}
            onWithdraw={onWithdraw}
            withdrawingWeaponId={withdrawingWeaponId}
          />
        </section>

        <section className="panel-card market-history-card">
          <div className="market-history-header">
            <h2>Istorija povucenog naoruzanja</h2>
            <p className="muted-text">Ukupno povuceno: {totalWithdrawnCount}</p>
          </div>

          <SimulationMarketWithdrawnTable weapons={withdrawnWeapons} />
        </section>
      </div>

      <MarketWeaponModal
        simulationId={simulationId}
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
