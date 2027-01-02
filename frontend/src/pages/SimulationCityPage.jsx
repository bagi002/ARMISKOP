import { StyleScope } from '../components/komanda';
import { useId } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CONFEDERATION_PAYER, CONFEDERATION_PAYER_PARAM } from '../context/ConfederationViewContext';
import useSimulationCity from '../hooks/useSimulationCity';
import useCityActions from '../hooks/useCityActions';
import { useCityPageSelection } from '../hooks/useCityPageSelection';
import CityHeader from '../components/CityHeader';
import LoadFailureState from '../components/LoadFailureState';
import CityOccupationBanner from '../components/CityOccupationBanner';
import { LoadingState, GameButton, GameTabPanels, GameTabs } from '../components/ui';
import { useMultiplayer } from '../context/MultiplayerContext';
import { resolveStateDeskBackLink } from '../utils/stateDeskUi';
import { resolveDirectoryBackLink } from '../utils/cityReturnPath';
import { resolveMapReturnPath } from '../utils/mapReturnContext';
import { toGameTabs } from '../utils/dossierUi';
import CityOverviewTab from '../components/city/CityOverviewTab';
import CityEconomyTab from '../components/city/CityEconomyTab';
import CityScienceTab from '../components/city/CityScienceTab';
import CityPopulationTab from '../components/city/CityPopulationTab';
import { formatPopulation } from '../utils/cityEconomyUi';
import { buildCityTabs } from '../utils/cityTabsUi';
import { resolveCityTabBudget, resolveSpendFund } from '../utils/stateBudgetSpendUi';
import useActionToasts from '../hooks/useActionToasts';
import { resolveUniversityFocusLock } from '../utils/universityControlUi';

const FAILURE_TEXTS = {
  failed: { title: 'Grad nije učitan' },
  missing: { title: 'Grad nije nađen', message: 'Ovaj grad više nije u partiji.' },
  denied: { title: 'Grad nije dostupan', message: 'Grad pripada drugoj državi. U ovoj partiji otvaraš samo svoje gradove.' }
};

function describeWorldMigration(worldMigration) {
  if (worldMigration > 0) return `Prethodni potez svjetskom selidbom došlo je ${formatPopulation(worldMigration)} stanovnika (nezaposlenost ispod svjetskog prosjeka).`;
  if (worldMigration < 0) return `Prethodni potez svjetskom selidbom otišlo je ${formatPopulation(-worldMigration)} stanovnika (nezaposlenost iznad svjetskog prosjeka).`;
  return 'Selidbom stanovnici zadržavaju nacionalnost; rođeni se dijele po shemi rođenih grada.';
}

// Grad clanice otvoren sa stranice konfederacije: kase, popusti vlade i placanje su konfederacije (REQ-SW-461).
function withPayer(record, payer) {
  const confederation = record?.confederationPayer;
  if (!confederation || payer !== 'confederation') return record;
  return {
    ...record,
    city: { ...record.city, governmentCostFactors: confederation.governmentCostFactors },
    stateBudget: confederation.budget,
    stateBudgetPots: confederation.budgetPots
  };
}

function CityRecord({ simulationId, cityId }) {
  const groupId = useId();
  const { ownedStates } = useMultiplayer();
  const { record: loadedRecord, loadFailure, isLoading, reload, actionError, notice, busyAction, runAction } = useSimulationCity(simulationId, cityId);
  useActionToasts({ notice, error: actionError });
  const selection = useCityPageSelection(groupId);
  const [searchParams] = useSearchParams();
  const asConfederation = searchParams.get(CONFEDERATION_PAYER_PARAM) === CONFEDERATION_PAYER && Boolean(loadedRecord?.confederationPayer);
  const payer = asConfederation ? CONFEDERATION_PAYER : 'state';
  const record = withPayer(loadedRecord, payer);
  const actions = useCityActions({ simulationId, cityId, record, runAction, selection, payer });

  if (loadFailure) {
    const mapPath = resolveMapReturnPath(searchParams, simulationId);
    const back = resolveStateDeskBackLink(searchParams, simulationId, ownedStates?.map(({ id }) => id), cityId)
      ?? resolveDirectoryBackLink(searchParams, simulationId)
      ?? (mapPath ? { to: mapPath, label: 'Nazad na mapu' } : { to: `/simulations/${simulationId}/cities`, label: 'Nazad na gradove' });
    return (
      <LoadFailureState error={loadFailure} texts={FAILURE_TEXTS} onRetry={reload} isRetrying={isLoading}
        action={<GameButton variant="ghost" to={back.to}>{back.label}</GameButton>} />
    );
  }

  if (!record) {
    return <LoadingState message="Učitavanje grada…" />;
  }

  const { city, costs } = record;
  const payerId = asConfederation ? record.confederationPayer.id : city.stateId;
  const fundOf = (action) => resolveSpendFund({ pots: record.stateBudgetPots, action, total: record.stateBudget, simulationId, payerId });
  const universities = record.universities ?? [];
  const tabs = toGameTabs(buildCityTabs(city, universities, record.science?.centers));
  const navigation = <GameTabs tabs={tabs} groupId={groupId} activeKey={selection.tab} onChange={selection.selectTab} label="Sekcije grada" />;

  return (
    <div className="ks-city-frame">
      <div className="simulation-main-content city-page city-page-v2">
        <CityHeader
          key={city.id}
          simulationId={simulationId}
          city={city}
          confederation={record.confederationPayer}
          budget={resolveCityTabBudget(record, selection.tab)}
          isRenaming={busyAction === 'rename'}
          onRename={actions.renameCity}
          isSettingCapital={busyAction === 'capital'}
          onSetCapital={actions.setCapital}
          tabs={navigation}
        />
        <CityOccupationBanner city={city} />

        <GameTabPanels tabs={tabs} groupId={groupId} activeKey={selection.tab} className="ks-city-tab-panel">
          {selection.tab === 'overview' ? (
            <CityOverviewTab
              city={city}
              universities={universities}
              costs={costs}
              universityCosts={record.universityCosts}
              hasBirthScheme={Boolean(record.birthScheme)}
              onOpenTab={selection.openOverviewTab}
            />
          ) : null}

          {selection.tab === 'economy' ? (
            <CityEconomyTab
              city={city}
              costs={costs}
              fund={fundOf('factory')}
              isPayerOwner={!asConfederation}
              busyAction={busyAction}
              suggestedName={record.suggestedFactoryName}
              selectedId={selection.factoryId}
              onSelect={selection.selectFactory}
              onBuild={actions.buildFactory}
              onInvest={actions.investInFactory}
              onRename={actions.renameFactory}
              developmentOptions={record.developmentCompanyOptions}
              developmentFund={fundOf('development')}
              onBuildDevelopment={actions.buildDevelopmentCompany}
              onInvestDevelopment={actions.investInDevelopment}
              onRenameDevelopment={actions.renameDevelopment}
            />
          ) : null}

          {selection.tab === 'science' ? (
            <CityScienceTab
              simulationId={simulationId}
              universities={universities}
              costs={record.universityCosts}
              suggestedName={record.suggestedUniversityName}
              fund={fundOf('university')}
              busyAction={busyAction}
              selectedId={selection.universityId}
              onSelect={selection.selectUniversity}
              onBuild={actions.buildUniversity}
              onInvest={actions.investInUniversity}
              onUpdate={actions.updateUniversity}
              science={record.science}
              onBuildCenter={actions.buildScienceCenter}
              onInvestCenter={actions.investInScienceCenter}
              onBranch={actions.setScienceCenterBranch}
              stateId={city.stateId}
              focusLock={resolveUniversityFocusLock(loadedRecord?.confederationPayer?.universityControl ?? null, asConfederation, loadedRecord?.confederationPayer?.universityGuidance ?? null)}
              managedByConfederation={asConfederation}
            />
          ) : null}
          {selection.tab === 'population' ? (
            <CityPopulationTab
              city={city}
              nationalities={record.nationalities}
              footnote={describeWorldMigration(city.lastWorldMigration)}
              costs={costs}
              fund={fundOf('infrastructure')}
              isBusy={busyAction === 'infrastructure'}
              onInvest={actions.investInfrastructure}
              birthScheme={record.birthScheme}
              payer={payer}
              isBirthBusy={busyAction === 'birth-share'}
              onInvestBirth={actions.investBirthShare}
            />
          ) : null}
        </GameTabPanels>
      </div>
    </div>
  );
}

function SimulationCityPage() {
  const { simulationId, cityId } = useParams();
  return (
    <StyleScope className="ks-city-screen">
      <CityRecord key={`${simulationId}/${cityId}`} simulationId={simulationId} cityId={cityId} />
    </StyleScope>
  );
}

export default SimulationCityPage;
