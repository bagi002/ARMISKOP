import { useSearchParams } from 'react-router-dom';
import ArmyEditorModal from './ArmyEditorModal';
import SimulationArmiesTable from './SimulationArmiesTable';
import { createEmptyArmyDraft, summarizeArmies } from '../utils/simulationArmiesUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton, GamePanel, SectionHeader, StatTile } from './ui';

// Lista vojski (REQ-SW-588, UI-07): naslov, sazetak kao StatTile i DataTable; nova vojska kroz GameModal.
// ?mine=1 (REQ-SW-599) = samo moje; bez filtera u SP/MP vidi i tudje (samo citanje, REQ-SW-615).
function SimulationArmiesView({ simulation, armies, isCreateModalOpen, isSaving, modalError, onArmyOpen, onOpenCreate, onCloseCreate, onCreateSubmit }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { ownsState, usesSeats } = useMultiplayer();
  const mineOnly = searchParams.get('mine') === '1';
  const visibleArmies = mineOnly ? armies.filter((army) => ownsState(army.stateId)) : armies;
  const ownStates = simulation.states.filter((state) => ownsState(state.id));
  const summary = summarizeArmies(visibleArmies);
  const setMineFilter = (onlyMine) => setSearchParams(onlyMine ? { mine: '1' } : {}, { replace: true });
  return (
    <div className="dossier-page" data-tour="page-armies">
      <SectionHeader
        eyebrow="Oruzane snage"
        title={mineOnly ? 'Moje vojske' : 'Vojske'}
        as="h1"
        description={mineOnly
          ? 'Vojske tvojih drzava. Klik bira vojsku, drugi klik (ili Enter) otvara njenu strukturu.'
          : usesSeats
            ? 'Sve vojske u partiji. Svoje otvaras; tudje su samo za pregled u listi.'
            : 'Klik bira vojsku, drugi klik (ili Enter) otvara njenu strukturu i organizaciju.'}
        actions={(
          <div className="armies-header-actions">
            {usesSeats ? (
              <div className="armies-filter" role="group" aria-label="Filter vojski">
                <GameButton size="small" variant={mineOnly ? 'ghost' : 'secondary'} onClick={() => setMineFilter(false)}>Sve</GameButton>
                <GameButton size="small" variant={mineOnly ? 'secondary' : 'ghost'} onClick={() => setMineFilter(true)}>Moje</GameButton>
              </div>
            ) : null}
            {ownStates.length ? <GameButton variant="primary" onClick={onOpenCreate}>Kreiraj vojsku</GameButton> : null}
          </div>
        )}
      />
      <div className="dossier-tiles">
        <StatTile label="Vojske" value={String(summary.count)} />
        <StatTile label="Poeni" value={formatRoundedNumber(summary.points)} tone="gold" />
        <StatTile label="Aktivni vojnici" value={summary.soldiers.toLocaleString('sr-RS')} />
        <StatTile label="Rezervni sastav" value={summary.reserve.toLocaleString('sr-RS')} />
      </div>
      <GamePanel chamfered={false} className="dossier-table-panel">
        <SimulationArmiesTable
          armies={visibleArmies}
          canOpen={(army) => ownsState(army.stateId)}
          onArmyOpen={onArmyOpen}
          emptyTitle={mineOnly ? 'Nema tvojih vojski' : 'Nema vojski'}
          emptyMessage={mineOnly ? 'Nijedna tvoja drzava jos nema vojsku.' : 'U ovoj partiji jos nema vojski.'}
        />
      </GamePanel>
      <ArmyEditorModal
        isOpen={isCreateModalOpen}
        initialDraft={createEmptyArmyDraft()}
        states={ownStates}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseCreate}
        onSubmit={onCreateSubmit}
      />
    </div>
  );
}

export default SimulationArmiesView;
