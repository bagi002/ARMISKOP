import { useSearchParams } from 'react-router-dom';
import ArmyRegistryDesk from './army/ArmyRegistryDesk';
import { filterVisibleArmies } from '../utils/armyRegistryDeskUi';
import ArmyEditorModal from './ArmyEditorModal';
import SimulationArmiesTable from './SimulationArmiesTable';
import { createEmptyArmyDraft, summarizeArmies } from '../utils/simulationArmiesUi';
import { buildArmyFilterTabs, resolveArmyListHeading } from '../utils/armyScreenUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton, GamePanel, ScopeSwitch, StatTile } from './ui';

// Spisak vojski u varijanti Štab (REQ-SW-588, REQ-SW-957): naslov, filter Moje/Sve sa brojem, sažetak i tabela
// kao glavni panel. ?mine=1 (REQ-SW-599) je prečica "Moje vojske"; bez filtera SP/MP vidi i tuđe (samo čitanje, REQ-SW-615).
function SimulationArmiesView({ simulation, armies: records, desk = false, isCreateModalOpen, isSaving, modalError, onArmyOpen, onOpenCreate, onCloseCreate, onCreateSubmit }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { ownsState, usesSeats } = useMultiplayer();
  const armies = filterVisibleArmies(records, simulation.states, { usesSeats, ownsState });
  const mineOnly = searchParams.get('mine') === '1';
  const visibleArmies = mineOnly ? armies.filter((army) => ownsState(army.stateId)) : armies;
  const ownStates = simulation.states.filter((state) => ownsState(state.id));
  const summary = summarizeArmies(visibleArmies);
  const heading = resolveArmyListHeading({ mineOnly, usesSeats });
  const [mine, all] = buildArmyFilterTabs(armies, ownsState);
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
  if (desk) return (
    <>
      <ArmyRegistryDesk simulation={simulation} armies={armies} visibleArmies={visibleArmies} summary={summary} mineOnly={mineOnly}
        usesSeats={usesSeats} ownsState={ownsState} setMineFilter={setMineFilter} createAction={createAction} onArmyOpen={onArmyOpen} empty={empty} />
      {editor}
    </>
  );

  return (
    <div className="army-list-page" data-tour="page-armies">
      <header className="army-list-head">
        <div className="army-list-title">
          <span className="ui-eyebrow">Oružane snage</span>
          <h1 className="ui-title">{heading.title}</h1>
          <p className="ui-muted">{heading.description}</p>
        </div>
        <div className="army-list-actions">
          {usesSeats ? (
            <ScopeSwitch
              label="Opseg vojski"
              mineOnly={mineOnly}
              onChange={setMineFilter}
              mineLabel={mine.label}
              allLabel={all.label}
              mineCount={mine.badge}
              allCount={all.badge}
            />
          ) : null}
          {createAction}
        </div>
      </header>
      <div className="army-list-tiles" role="group" aria-label="Sažetak prikazanih vojski">
        <StatTile label="Vojske" value={String(summary.count)} />
        <StatTile label="Borbeni poeni" value={formatRoundedNumber(summary.points)} tone="gold" />
        <StatTile label="Aktivni vojnici" value={summary.soldiers.toLocaleString('sr-RS')} />
        <StatTile label="Rezervni sastav" value={summary.reserve.toLocaleString('sr-RS')} />
      </div>
      <GamePanel main className="army-list-panel">
        <SimulationArmiesTable
          armies={visibleArmies}
          canOpen={(army) => ownsState(army.stateId)}
          onArmyOpen={onArmyOpen}
          emptyTitle={empty.title} emptyMessage={empty.message}
          emptyAction={createAction}
        />
      </GamePanel>
      {editor}
    </div>
  );
}

export default SimulationArmiesView;
