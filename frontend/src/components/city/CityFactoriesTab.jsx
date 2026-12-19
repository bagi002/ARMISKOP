import { useParams, useSearchParams } from 'react-router-dom';
import { RETURN_PARAM } from '../../utils/cityReturnPath';
import { formatEur } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import CityFactoriesSummary from '../CityFactoriesSummary';
import CityFactoryBuildRow from '../CityFactoryBuildRow';
import CityFactoryDetail from './CityFactoryDetail';
import CityFactoryList from './CityFactoryList';
import { FactoryRules } from './CityRules';
import { GameButton, GamePanel } from '../ui';

// Kartica "Fabrike": zbir, lista levo i detalj izabrane fabrike desno (ili forma za gradnju).
function CityFactoriesTab({ city, costs, stateBudget, busyAction, suggestedName, selectedId, onSelect, onBuild, onInvest, onRename }) {
  const { simulationId } = useParams();
  const [searchParams] = useSearchParams();
  const from = searchParams.get(RETURN_PARAM);
  const registryPath = `/simulations/${simulationId}/factories`;
  const returnTo = from === registryPath || from?.startsWith(`${registryPath}?`) ? from : null;
  const factories = city.factories;
  const names = factories.map((factory) => factory.name);
  const selection = resolveSelection(factories, selectedId);

  return (
    <GamePanel className="asset-workspace">
      <div className="asset-toolbar">
        <CityFactoriesSummary summary={summarizeCityFactories(city)} />
        <div className="asset-toolbar-actions">
          {returnTo ? <GameButton to={returnTo}>Nazad na fabrike</GameButton> : null}
          <FactoryRules />
          <GameButton aria-pressed={selection.isNew} onClick={() => onSelect(NEW_ITEM)} variant={selection.isNew ? 'primary' : 'secondary'}
          >
            + Nova fabrika · {formatEur(costs.factoryBuildCost)}
          </GameButton>
        </div>
      </div>

      <div className="asset-master-detail">
        <div className="asset-master">
          <CityFactoryList factories={factories} selectedId={selection.item?.id ?? ''} onSelect={onSelect} />
        </div>
        <div className="asset-detail-slot">
          {selection.isNew ? (
            <GamePanel as="article" className="asset-detail" aria-label="Nova fabrika" title="Nova fabrika">
              <p className="ui-muted">
                Nova fabrika pocinje na nivou 1. Cesto se vise isplati podici nivo postojece fabrike nego graditi novu.
              </p>
              <GamePanel title="Odluke" chamfered={false} className="asset-decisions">
                <CityFactoryBuildRow
                  suggestedName={suggestedName ?? ''}
                  cityFactoryNames={names}
                  buildCost={costs.factoryBuildCost}
                  stateBudget={stateBudget}
                  isBusy={busyAction === 'build'}
                  onBuild={onBuild}
                />
              </GamePanel>
            </GamePanel>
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
    </GamePanel>
  );
}

export default CityFactoriesTab;
