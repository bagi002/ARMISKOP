import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  changeStateCapital,
  fetchSimulationStateEconomy,
  investInStateFactories,
  investInStateInfrastructure
} from '../api/simulationEconomyApi';
import useSimulationStateEconomy from '../hooks/useSimulationStateEconomy';
import useStateEditor from '../hooks/useStateEditor';
import SimulationSidebar from '../components/SimulationSidebar';
import SimulationCitiesTable from '../components/SimulationCitiesTable';
import SimulationFactoriesTable from '../components/SimulationFactoriesTable';
import EconomyTabs from '../components/EconomyTabs';
import StateArmyPanel from '../components/StateArmyPanel';
import StateBulkActionsPanel from '../components/StateBulkActionsPanel';
import StateCapitalPicker from '../components/StateCapitalPicker';
import StateEditorDialog from '../components/StateEditorDialog';
import StateEconomyHeader from '../components/StateEconomyHeader';
import StateEconomyStats from '../components/StateEconomyStats';
import { formatEur, formatXp } from '../utils/cityEconomyUi';

function SimulationStatePage() {
  const { simulationId, stateId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, loadError, actionError, notice, busyAction, runAction } = useSimulationStateEconomy(simulationId, stateId);
  const editor = useStateEditor(simulationId, stateId, () => runAction(
    'edit',
    () => fetchSimulationStateEconomy(simulationId, stateId),
    'Izmene drzave su sacuvane.'
  ));

  if (loadError) {
    return (
      <section className="panel-card">
        <h1>Drzava nije dostupna</h1>
        <p className="form-message error">{loadError}</p>
        <Link to={`/simulations/${simulationId}/states`} className="button secondary">Nazad na drzave</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje drzave...</p></section>;
  }

  const { simulation, state, cities, factories, limits, armies, armyCategories, armyPoints } = record;
  const canManage = state.canManage && cities.length > 0;
  const tabs = [
    { key: 'cities', label: 'Gradovi', count: cities.length },
    { key: 'factories', label: 'Fabrike', count: factories.length, alert: state.decliningFactoryCount > 0 ? 'Neke fabrike padaju nivo' : '' },
    { key: 'armies', label: 'Vojska', count: armies.length },
    ...(canManage ? [{ key: 'manage', label: 'Grupno upravljanje' }] : [])
  ];
  const requestedTab = searchParams.get('tab');
  const activeTab = tabs.some((tab) => tab.key === requestedTab) ? requestedTab : 'cities';
  const showMembers = state.isConfederation;

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="states" />
      <div className="simulation-main-content city-page">
        <StateEconomyHeader
          simulationId={simulationId}
          simulationName={simulation.name}
          state={state}
          onEdit={editor.open}
          isOpeningEditor={editor.isOpening}
        />
        {editor.openError ? <p className="form-message error city-page-message">{editor.openError}</p> : null}
        {actionError ? <p className="form-message error city-page-message">{actionError}</p> : null}
        {notice ? <p className="form-message success city-page-message" role="status">{notice}</p> : null}
        <StateEconomyStats simulationId={simulationId} state={state} />
        <EconomyTabs tabs={tabs} activeKey={activeTab} onChange={(key) => setSearchParams(key === 'cities' ? {} : { tab: key })} />
        {activeTab === 'cities' ? (
          <section className="panel-card economy-card">
            <p className="muted-text economy-tab-hint">Klik na grad otvara upravljanje: ime, infrastruktura i fabrike.</p>
            {state.canManage && cities.length > 1 ? (
              <StateCapitalPicker
                cities={cities}
                isBusy={busyAction === 'capital'}
                onChange={(city) => runAction(
                  'capital',
                  () => changeStateCapital(simulationId, stateId, city.id),
                  `${city.name} je novi glavni grad.`
                )}
              />
            ) : null}
            <SimulationCitiesTable
              simulationId={simulationId}
              cities={cities}
              showState={showMembers}
              emptyText={showMembers ? 'Clanice konfederacije jos nemaju gradove.' : 'Drzava nema gradove (nema teritoriju na mapi).'}
            />
          </section>
        ) : null}
        {activeTab === 'factories' ? (
          <section className="panel-card economy-card">
            <p className="muted-text economy-tab-hint">
              Klik na fabriku otvara njen grad, gde se gradi nova fabrika ili ulaze XP u postojecu.
            </p>
            <SimulationFactoriesTable
              simulationId={simulationId}
              factories={factories}
              showState={showMembers}
              emptyText="Drzava jos nema fabrika."
            />
          </section>
        ) : null}
        {activeTab === 'armies' ? (
          <StateArmyPanel
            simulationId={simulationId}
            armies={armies}
            armyCategories={armyCategories}
            armyPoints={armyPoints}
            showState={showMembers}
          />
        ) : null}
        {activeTab === 'manage' ? (
          <StateBulkActionsPanel
            state={state}
            cities={cities}
            factoryCount={factories.length}
            limits={limits}
            busyAction={busyAction}
            onInvestInfrastructure={(points, cost) => runAction(
              'bulk-infrastructure',
              () => investInStateInfrastructure(simulationId, stateId, points),
              `Svaki grad je dobio ${points} poena infrastrukture (${formatEur(cost)}).`
            )}
            onInvestFactories={(points, cost) => runAction(
              'bulk-factories',
              () => investInStateFactories(simulationId, stateId, points),
              `Svaka fabrika je dobila ${formatXp(points)} (${formatEur(cost)}).`
            )}
          />
        ) : null}
      </div>
      <StateEditorDialog simulationId={simulationId} editor={editor} />
    </div>
  );
}

export default SimulationStatePage;
