import { formatEur } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import CityFactoriesSummary from '../CityFactoriesSummary';
import CityFactoryBuildRow from '../CityFactoryBuildRow';
import CityFactoryDetail from './CityFactoryDetail';
import CityFactoryList from './CityFactoryList';
import { FactoryRules } from './CityRules';

// Kartica "Fabrike": zbir, lista levo i detalj izabrane fabrike desno (ili forma za gradnju).
function CityFactoriesTab({ city, costs, stateBudget, busyAction, suggestedName, selectedId, onSelect, onBuild, onInvest, onRename }) {
  const factories = city.factories;
  const names = factories.map((factory) => factory.name);
  const selection = resolveSelection(factories, selectedId);

  return (
    <section className="panel-card economy-card asset-workspace">
      <div className="asset-toolbar">
        <CityFactoriesSummary summary={summarizeCityFactories(city)} />
        <div className="asset-toolbar-actions">
          <FactoryRules />
          <button
            type="button"
            className={`button ${selection.isNew ? 'primary' : 'secondary'}`}
            aria-pressed={selection.isNew}
            onClick={() => onSelect(NEW_ITEM)}
          >
            + Nova fabrika · {formatEur(costs.factoryBuildCost)}
          </button>
        </div>
      </div>

      <div className="asset-master-detail">
        <div className="asset-master">
          {factories.length > 0 ? (
            <CityFactoryList factories={factories} selectedId={selection.item?.id ?? ''} onSelect={onSelect} />
          ) : (
            <p className="city-empty-note muted-text">U gradu jos nema fabrika, pa su svi stanovnici nezaposleni.</p>
          )}
        </div>
        <div className="asset-detail-slot">
          {selection.isNew ? (
            <article className="asset-detail" aria-label="Nova fabrika">
              <header className="asset-detail-head"><h3>Nova fabrika</h3></header>
              <p className="muted-text">
                Nova fabrika pocinje na nivou 1. Cesto se vise isplati podici nivo postojece fabrike nego graditi novu.
              </p>
              <CityFactoryBuildRow
                suggestedName={suggestedName ?? ''}
                cityFactoryNames={names}
                buildCost={costs.factoryBuildCost}
                stateBudget={stateBudget}
                isBusy={busyAction === 'build'}
                onBuild={onBuild}
              />
            </article>
          ) : (
            <CityFactoryDetail
              factory={selection.item}
              otherNames={names.filter((name) => name !== selection.item.name)}
              costs={costs}
              stateBudget={stateBudget}
              busyAction={busyAction}
              onInvest={onInvest}
              onRename={onRename}
            />
          )}
        </div>
      </div>
    </section>
  );
}

export default CityFactoriesTab;
