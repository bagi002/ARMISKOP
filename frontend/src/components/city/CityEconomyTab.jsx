import { formatEur } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import {
  DEVELOPMENT_PREFIX, LATEST_DEVELOPMENT_ITEM, NEW_DEVELOPMENT_ITEM, NEW_ITEM, resolveSelection
} from '../../hooks/useCityPageSelection';
import CityDevelopmentBuild from './CityDevelopmentBuild';
import CityDevelopmentDetail from './CityDevelopmentDetail';
import CityDevelopmentList from './CityDevelopmentList';
import CityFactoriesSummary from '../CityFactoriesSummary';
import CityFactoryBuildRow from '../CityFactoryBuildRow';
import CityAssetLayout from './CityAssetLayout';
import CityFactoryDetail from './CityFactoryDetail';
import CityFactoryList from './CityFactoryList';
import { FACTORY_EXPLANATIONS } from './CityRules';
import { GameButton, GamePanel } from '../ui';

// Vrste stavki Privrede: fabrike i razvojne kompanije dijele jedan spisak.
const ECONOMY_KINDS = Object.freeze([{ key: 'factory', label: 'Fabrike' }, { key: 'development', label: 'Razvojne kompanije' }]);

// Kojoj formi ili stavci vodi izabrani ID (?factory=): razvojne kompanije nose prefiks.
function resolveEconomySelection(items, selectedId) {
  if (selectedId === NEW_DEVELOPMENT_ITEM) return { isNew: true, item: null, newKind: 'development' };
  const developments = items.filter((item) => item.kind === 'development');
  if (selectedId === LATEST_DEVELOPMENT_ITEM && developments.length > 0) {
    return { isNew: false, item: developments.reduce((latest, item) => (item.developmentId > latest.developmentId ? item : latest)) };
  }
  const pool = selectedId === 'latest' ? items.filter((item) => item.kind === 'factory') : items;
  return { ...resolveSelection(pool, selectedId), newKind: 'factory' };
}

// Kartica "Privreda" (REQ-SW-1581, REQ-SW-1638): fabrike i razvojne kompanije grada u uskom spisku i izabrana u širokom detalju.
function CityEconomyTab({
  city, costs, fund, isPayerOwner, busyAction, suggestedName, selectedId, onSelect, onBuild, onInvest, onRename,
  developmentOptions, developmentFund, onBuildDevelopment, onInvestDevelopment, onRenameDevelopment
}) {
  const factories = city.factories;
  const companies = city.developmentCompanies ?? [];
  const items = [
    ...factories.map((factory) => ({ ...factory, kind: 'factory' })),
    ...companies.map((company) => ({ ...company, id: `${DEVELOPMENT_PREFIX}${company.id}`, developmentId: company.id, kind: 'development' }))
  ];
  const names = factories.map((factory) => factory.name);
  const companyNames = companies.map((company) => company.name);
  const selection = resolveEconomySelection(items, selectedId);
  const canOpenDevelopment = Boolean(developmentOptions?.canOpen);

  return (
    <CityAssetLayout
      title="Privreda grada"
      summary={<CityFactoriesSummary summary={summarizeCityFactories(city)} />}
      items={items}
      kinds={ECONOMY_KINDS}
      searchLabel={companies.length > 0 ? 'Pretraži privredu' : 'Pretraži fabrike'}
      detailLabel={selection.item?.kind === 'development' || selection.newKind === 'development' ? 'Detalj razvojne kompanije' : 'Detalj fabrike'}
      selected={{ ...selection, onSelect }}
      renderList={(visible) => {
        const shownFactories = visible.filter((item) => item.kind === 'factory');
        const shownCompanies = visible.filter((item) => item.kind === 'development').map((item) => ({ ...item, id: item.developmentId }));
        return (
          <div className="ks-city-economy-lists">
            {shownFactories.length > 0 || companies.length === 0
              ? <CityFactoryList factories={shownFactories} selectedId={selection.item?.id ?? ''} onSelect={onSelect} /> : null}
            {shownCompanies.length > 0
              ? <CityDevelopmentList companies={shownCompanies} selectedId={selection.item?.id ?? ''} onSelect={onSelect} /> : null}
          </div>
        );
      }}
      actions={(
        <>
          <GameButton aria-pressed={selection.isNew && selection.newKind === 'factory'} onClick={() => onSelect(NEW_ITEM)} variant="secondary">
            + Nova fabrika · {formatEur(costs.factoryBuildCost)}
          </GameButton>
          {canOpenDevelopment ? (
            <GameButton aria-pressed={selection.newKind === 'development' && selection.isNew} onClick={() => onSelect(NEW_DEVELOPMENT_ITEM)} variant="secondary">
              + Razvojna kompanija
            </GameButton>
          ) : null}
        </>
      )}
    >
      {selection.isNew && selection.newKind === 'development' ? (
        <CityDevelopmentBuild options={developmentOptions} companyNames={companyNames} stateBudget={developmentFund.amount}
          isBusy={busyAction === 'build-development'} onBuild={onBuildDevelopment} />
      ) : selection.isNew ? (
        <GamePanel as="article" className="asset-detail ks-city-detail ks-city-build" aria-label="Nova fabrika" title="Nova fabrika">
          <p className="ui-muted">
            {factories.length === 0
              ? 'U gradu još nema fabrika, pa su svi stanovnici nezaposleni. Fabrika počinje na nivou 1.'
              : 'Nova fabrika počinje na nivou 1. Često se više isplati podići nivo postojeće fabrike nego graditi novu.'}
          </p>
          <CityFactoryBuildRow
            suggestedName={suggestedName ?? ''}
            cityFactoryNames={names}
            buildCost={costs.factoryBuildCost}
            stateBudget={fund.amount}
            isBusy={busyAction === 'build'}
            onBuild={onBuild}
          />
          {FACTORY_EXPLANATIONS.map((item) => (
            <details key={item.title} className="ks-city-explain"><summary>{item.title}</summary>{item.body}</details>
          ))}
        </GamePanel>
      ) : selection.item.kind === 'development' ? (
        <CityDevelopmentDetail
          company={{ ...selection.item, id: selection.item.developmentId }}
          cityPerks={city.developmentPerks}
          otherNames={companyNames.filter((name) => name !== selection.item.name)}
          fund={developmentFund}
          busyAction={busyAction}
          onInvest={onInvestDevelopment}
          onRename={onRenameDevelopment}
        />
      ) : (
        <CityFactoryDetail
          city={city}
          factory={selection.item}
          otherNames={names.filter((name) => name !== selection.item.name)}
          costs={costs}
          fund={fund}
          isPayerOwner={isPayerOwner}
          busyAction={busyAction}
          onInvest={onInvest}
          onRename={onRename}
        />
      )}
    </CityAssetLayout>
  );
}

export default CityEconomyTab;
