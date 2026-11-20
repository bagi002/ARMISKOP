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
import SimulationFactoriesTable from '../components/SimulationFactoriesTable';
import StateArmyPanel from '../components/StateArmyPanel';
import StateEditorDialog from '../components/StateEditorDialog';
import StateUprisingPanel from '../components/StateUprisingPanel';
import StateBanner from '../components/state/StateBanner';
import StateCitiesDirectory from '../components/state/StateCitiesDirectory';
import StateEconomyTab from '../components/state/StateEconomyTab';
import StateManageTab from '../components/state/StateManageTab';
import StateSectionNav from '../components/state/StateSectionNav';
import StateOverviewTab from '../components/state/StateOverviewTab';
import StatePeopleTab from '../components/state/StatePeopleTab';
import StateEducationCard from '../components/education/StateEducationCard';
import StateGovernmentTab from '../components/government/StateGovernmentTab';
import StateRelationsTab from '../components/diplomacy/StateRelationsTab';
import { formatEur, formatXp } from '../utils/cityEconomyUi';
import { ConfederationViewProvider } from '../context/ConfederationViewContext';

function buildTabs(state, cities, factories, armies, education) {
  return [
    { key: 'overview', label: 'Pregled', icon: 'overview' },
    { key: 'cities', label: 'Gradovi', icon: 'cities', count: cities.length, alert: state.occupiedCityCount > 0 ? 'Ima okupiranih gradova' : '' },
    { key: 'people', label: 'Stanovnistvo', icon: 'people' },
    { key: 'factories', label: 'Fabrike', icon: 'factories', count: factories.length, alert: state.decliningFactoryCount > 0 ? 'Neke fabrike padaju nivo' : '' },
    { key: 'armies', label: 'Vojska', icon: 'armies', count: armies.length },
    { key: 'economy', label: 'Ekonomija', icon: 'coins' },
    ...(state.isUnEntity ? [] : [{ key: 'government', label: 'Vlada', icon: 'government' }, { key: 'relations', label: 'Odnosi', icon: 'relations' }]),
    ...(education ? [{ key: 'education', label: 'Obrazovanje', icon: 'universities', alert: education.gdp?.isRisk || education.knowledge?.isRisk ? 'Rizik odliva mozgova' : '' }] : []),
    ...((state.canManage || state.canChangeCapital) && cities.length > 0 ? [{ key: 'manage', label: 'Upravljanje', icon: 'manage' }] : []),
    ...(state.canManage && state.isExile ? [{ key: 'uprising', label: 'Ustanak', icon: 'uprising', alert: 'Drzava je u egzilu' }] : [])
  ];
}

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

  const { simulation, state, cities, factories, armies, armyCategories, armyPoints, armySoldiers, armyFormationSoldiers, education } = record;
  const tabs = buildTabs(state, cities, factories, armies, education);
  const requestedTab = searchParams.get('tab');
  const activeTab = tabs.some((tab) => tab.key === requestedTab) ? requestedTab : 'overview';
  const showMembers = state.isConfederation;
  const selectTab = (key) => setSearchParams(key === 'overview' ? {} : { tab: key }, { replace: true });

  return (
    <ConfederationViewProvider confederationId={state.isConfederation ? state.id : null}>
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="states" />
      <div className="simulation-main-content city-page state-page state-command">
        <StateBanner
          simulationId={simulationId}
          simulationName={simulation.name}
          state={state}
          onEdit={editor.open}
          isOpeningEditor={editor.isOpening}
        />
        {editor.openError ? <p className="form-message error city-page-message" role="alert">{editor.openError}</p> : null}
        {actionError ? <p className="form-message error city-page-message" role="alert">{actionError}</p> : null}
        {notice ? <p className="form-message success city-page-message" role="status">{notice}</p> : null}
        <StateSectionNav tabs={tabs} activeKey={activeTab} onChange={selectTab} />

        {activeTab === 'overview' ? (
          <StateOverviewTab simulationId={simulationId} record={record} canManage={tabs.some((tab) => tab.key === 'manage')} onOpenTab={selectTab} />
        ) : null}
        {activeTab === 'cities' ? <StateCitiesDirectory simulationId={simulationId} cities={cities} showState={showMembers} /> : null}
        {activeTab === 'people' ? <StatePeopleTab simulationId={simulationId} record={record} /> : null}
        {activeTab === 'education' ? (
          <div className="state-detail-tab"><StateEducationCard simulationId={simulationId} stateId={stateId} education={education} /></div>
        ) : null}
        {activeTab === 'factories' ? (
          <section className="panel-card economy-card">
            <SimulationFactoriesTable simulationId={simulationId} factories={factories} showState={showMembers} emptyText="Drzava jos nema fabrika." />
          </section>
        ) : null}
        {activeTab === 'armies' ? (
          <StateArmyPanel simulationId={simulationId} stateId={stateId} armies={armies} armyCategories={armyCategories} armyPoints={armyPoints}
            armySoldiers={armySoldiers} armyFormationSoldiers={armyFormationSoldiers} showState={showMembers} showBudgets={!state.isUnEntity} />
        ) : null}
        {activeTab === 'economy' ? <StateEconomyTab simulationId={simulationId} stateId={stateId} refreshKey={state.budget} /> : null}
        {activeTab === 'government' ? <StateGovernmentTab simulationId={simulationId} stateId={stateId} /> : null}
        {activeTab === 'relations' ? <StateRelationsTab simulationId={simulationId} stateId={stateId} /> : null}
        {activeTab === 'manage' ? (
          <StateManageTab
            simulationId={simulationId}
            record={record}
            busyAction={busyAction}
            onEdit={editor.open}
            isOpeningEditor={editor.isOpening}
            onRefresh={() => runAction('refresh', () => fetchSimulationStateEconomy(simulationId, stateId), 'Stanje drzave je osvezeno.')}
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
            onChangeCapital={(city) => runAction(
              'capital',
              () => changeStateCapital(simulationId, stateId, city.id),
              `${city.name} je novi glavni grad.`
            )}
          />
        ) : null}
        {activeTab === 'uprising' ? <StateUprisingPanel simulationId={simulationId} state={state} /> : null}
      </div>
      <StateEditorDialog simulationId={simulationId} editor={editor} />
    </div>
    </ConfederationViewProvider>
  );
}

export default SimulationStatePage;
