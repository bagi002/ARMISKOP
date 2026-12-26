import { useSearchParams } from 'react-router-dom';
import ArmyRegistryDesk from './army/ArmyRegistryDesk';
import { filterVisibleArmies } from '../utils/armyRegistryDeskUi';
import ArmyEditorModal from './ArmyEditorModal';
import { createEmptyArmyDraft, summarizeArmies } from '../utils/simulationArmiesUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton } from './ui';

// Spisak vojski (REQ-SW-588, REQ-SW-957). ?mine=1 (REQ-SW-599) je prečica "Moje vojske"; bez filtera SP/MP vidi i tuđe (samo čitanje, REQ-SW-615).
function SimulationArmiesView({ simulation, armies: records, isCreateModalOpen, isSaving, modalError, onArmyOpen, onOpenCreate, onCloseCreate, onCreateSubmit }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { ownsState, usesSeats } = useMultiplayer();
  const armies = filterVisibleArmies(records, simulation.states, { usesSeats, ownsState });
  const mineOnly = searchParams.get('mine') === '1';
  const visibleArmies = mineOnly ? armies.filter((army) => ownsState(army.stateId)) : armies;
  const ownStates = simulation.states.filter((state) => ownsState(state.id));
  const summary = summarizeArmies(visibleArmies);
  const setMineFilter = (onlyMine) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    if (onlyMine) next.set('mine', '1');
    else next.delete('mine');
    return next;
  }, { replace: true });
  const createAction = ownStates.length ? <GameButton variant="primary" onClick={onOpenCreate}>Kreiraj vojsku</GameButton> : null;

  const empty = {
    title: mineOnly ? 'Nemaš nijednu vojsku' : 'Nema vojski',
    message: mineOnly
      ? (ownStates.length ? 'Tvoje države još nemaju vojsku. Prvu napravi dugmetom „Kreiraj vojsku“.' : 'Nijedna tvoja država još nema vojsku.')
      : 'U ovoj partiji još nema vojski.'
  };
  const editor = (
    <ArmyEditorModal isOpen={isCreateModalOpen} initialDraft={createEmptyArmyDraft()} states={ownStates}
      isSaving={isSaving} errorMessage={modalError} onClose={onCloseCreate} onSubmit={onCreateSubmit} />
  );
  return (
    <>
      <ArmyRegistryDesk simulation={simulation} armies={armies} visibleArmies={visibleArmies} summary={summary} mineOnly={mineOnly}
        usesSeats={usesSeats} ownsState={ownsState} setMineFilter={setMineFilter} createAction={createAction} onArmyOpen={onArmyOpen} empty={empty} />
      {editor}
    </>
  );
}

export default SimulationArmiesView;
