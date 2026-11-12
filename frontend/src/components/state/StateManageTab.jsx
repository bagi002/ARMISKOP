import StateBulkActionsPanel from '../StateBulkActionsPanel';
import StateCapitalPicker from '../StateCapitalPicker';
import DashCard from './DashCard';

// Kartica "Upravljanje": grupna ulaganja levo, glavni grad i podaci drzave desno.
function StateManageTab({ record, busyAction, onInvestInfrastructure, onInvestFactories, onChangeCapital, onEdit, isOpeningEditor }) {
  const { state, cities, factories, limits } = record;
  return (
    <div className="state-manage-grid">
      <div className="state-manage-main">
        {state.canManage || state.canInvestMembers ? (
          <StateBulkActionsPanel
            state={state}
            cities={cities}
            factories={factories}
            limits={limits}
            busyAction={busyAction}
            onInvestInfrastructure={onInvestInfrastructure}
            onInvestFactories={onInvestFactories}
          />
        ) : (
          <DashCard title="Konfederacija">
            <p className="muted-text">Gradove i fabrike vode republike clanice; konfederacija bira samo svoj glavni grad.</p>
          </DashCard>
        )}
      </div>
      <div className="state-manage-side">
        <DashCard title={state.isConfederation ? 'Glavni grad konfederacije' : 'Glavni grad'} meta="bez troska">
          {cities.length > 1 ? (
            <StateCapitalPicker cities={cities} isBusy={busyAction === 'capital'} onChange={onChangeCapital} />
          ) : (
            <p className="muted-text">Drzava ima samo jedan grad, pa je on glavni grad.</p>
          )}
        </DashCard>
        <DashCard title="Podaci drzave">
          <p className="muted-text">Ime, boja na mapi, tip drzave i clanice konfederacije.</p>
          <button type="button" className="button secondary" onClick={onEdit} disabled={isOpeningEditor}>
            {isOpeningEditor ? 'Ucitavanje...' : '✎ Uredi drzavu'}
          </button>
        </DashCard>
      </div>
    </div>
  );
}

export default StateManageTab;
