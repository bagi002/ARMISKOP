import { useSearchParams } from 'react-router-dom';
import ArmyEditorModal from './ArmyEditorModal';
import SimulationArmiesTable from './SimulationArmiesTable';
import { createEmptyArmyDraft, summarizeArmies } from '../utils/simulationArmiesUi';
import { resolveArmyListHeading } from '../utils/armyScreenUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton, GamePanel, ScopeSwitch, StatTile } from './ui';

// Spisak vojski u varijanti Štab (REQ-SW-588, REQ-SW-957): naslov, filter Moje/Sve sa brojem, sažetak i tabela
// kao glavni panel. ?mine=1 (REQ-SW-599) je prečica "Moje vojske"; bez filtera SP/MP vidi i tuđe (samo čitanje, REQ-SW-615).
function SimulationArmiesView({ simulation, armies, isCreateModalOpen, isSaving, modalError, onArmyOpen, onOpenCreate, onCloseCreate, onCreateSubmit }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { ownsState, usesSeats } = useMultiplayer();
  const mineOnly = searchParams.get('mine') === '1';
  const visibleArmies = mineOnly ? armies.filter((army) => ownsState(army.stateId)) : armies;
  const ownStates = simulation.states.filter((state) => ownsState(state.id));
  const summary = summarizeArmies(visibleArmies);
  const heading = resolveArmyListHeading({ mineOnly, usesSeats });
  const setMineFilter = (key) => setSearchParams(key === 'mine' ? { mine: '1' } : {}, { replace: true });
  const createAction = ownStates.length ? <GameButton variant="primary" onClick={onOpenCreate}>Kreiraj vojsku</GameButton> : null;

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
              onChange={(onlyMine) => setMineFilter(onlyMine ? 'mine' : 'all')}
              mineLabel="Moje"
              allLabel="Sve"
              mineCount={String(armies.filter((army) => ownsState(army.stateId)).length)}
              allCount={String(armies.length)}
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
          emptyTitle={mineOnly ? 'Nemaš nijednu vojsku' : 'Nema vojski'}
          emptyMessage={mineOnly
            ? (ownStates.length ? 'Tvoje države još nemaju vojsku. Prvu napravi dugmetom „Kreiraj vojsku“.' : 'Nijedna tvoja država još nema vojsku.')
            : 'U ovoj partiji još nema vojski.'}
          emptyAction={createAction}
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
