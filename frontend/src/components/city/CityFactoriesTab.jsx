import { useParams, useSearchParams } from 'react-router-dom';
import { RETURN_PARAM } from '../../utils/cityReturnPath';
import { formatEur } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { NEW_ITEM, resolveSelection } from '../../hooks/useCityPageSelection';
import CityFactoriesSummary from '../CityFactoriesSummary';
import CityFactoryBuildRow from '../CityFactoryBuildRow';
import CityFactoryDetail from './CityFactoryDetail';
import CityAssetRegister from './CityAssetRegister';
import CityFactoryList from './CityFactoryList';
import { FactoryRules } from './CityRules';
import { GameButton, GamePanel } from '../ui';

// Kartica "Fabrike": zbir, lista levo i detalj izabrane fabrike desno (ili forma za gradnju).
function CityFactoriesTab({ desk = false, city, costs, fund, isPayerOwner, busyAction, suggestedName, selectedId, onSelect, onBuild, onInvest, onRename }) {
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
        {desk ? <h2>Fabrike grada</h2> : null}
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
        <CityAssetRegister desk={desk} items={factories} label="Pretraži fabrike">
          {(visible) => <CityFactoryList desk={desk} factories={visible} selectedId={selection.item?.id ?? ''} onSelect={onSelect} />}
        </CityAssetRegister>
        <div className="asset-detail-slot" key={desk ? selection.item?.id ?? NEW_ITEM : undefined}
          tabIndex={desk ? 0 : undefined} role={desk ? 'region' : undefined} aria-label={desk ? 'Detalj fabrike' : undefined}>
          {selection.isNew ? (
            <GamePanel as="article" className="asset-detail" aria-label="Nova fabrika" title="Nova fabrika">
              <p className="ui-muted">
                Nova fabrika počinje na nivou 1. Često se više isplati podići nivo postojeće fabrike nego graditi novu.
              </p>
              <GamePanel title="Odluke" chamfered={false} className="asset-decisions">
                <CityFactoryBuildRow
                  suggestedName={suggestedName ?? ''}
                  cityFactoryNames={names}
                  buildCost={costs.factoryBuildCost}
                  stateBudget={fund.amount}
                  isBusy={busyAction === 'build'}
                  onBuild={onBuild}
                />
              </GamePanel>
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
              desk={desk}
            />
          )}
        </div>
      </div>
    </GamePanel>
  );
}

export default CityFactoriesTab;
