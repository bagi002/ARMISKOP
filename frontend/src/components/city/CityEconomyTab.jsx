import { formatEur } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import CityFactoriesSummary from '../CityFactoriesSummary';
import CityFactoryBuildRow from '../CityFactoryBuildRow';
import CityAssetLayout from './CityAssetLayout';
import CityFactoryDetail from './CityFactoryDetail';
import CityFactoryList from './CityFactoryList';
import { FACTORY_EXPLANATIONS } from './CityRules';
import { GameButton, GamePanel } from '../ui';

// Vrste stavki Privrede; razvojne kompanije (#1181) dodaju svoju vrstu i svoje stavke u isti spisak.
const ECONOMY_KINDS = Object.freeze([{ key: 'factory', label: 'Fabrike' }]);

// Kartica "Privreda" (REQ-SW-1581): fabrike grada u uskom spisku i izabrana u širokom detalju, ili gradnja nove.
function CityEconomyTab({ city, costs, fund, isPayerOwner, busyAction, suggestedName, selectedId, onSelect, onBuild, onInvest, onRename }) {
  const factories = city.factories;
  const items = factories.map((factory) => ({ ...factory, kind: 'factory' }));
  const names = factories.map((factory) => factory.name);
  const selection = resolveSelection(factories, selectedId);

  return (
    <CityAssetLayout
      title="Privreda grada"
      summary={<CityFactoriesSummary summary={summarizeCityFactories(city)} />}
      items={items}
      kinds={ECONOMY_KINDS}
      searchLabel="Pretraži fabrike"
      detailLabel="Detalj fabrike"
      selected={{ ...selection, onSelect }}
      renderList={(visible) => <CityFactoryList factories={visible} selectedId={selection.item?.id ?? ''} onSelect={onSelect} />}
      actions={(
        <GameButton aria-pressed={selection.isNew} onClick={() => onSelect(NEW_ITEM)} variant="secondary">
          + Nova fabrika · {formatEur(costs.factoryBuildCost)}
        </GameButton>
      )}
    >
      {selection.isNew ? (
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
