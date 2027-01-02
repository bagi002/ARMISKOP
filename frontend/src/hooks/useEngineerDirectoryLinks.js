import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../context/MultiplayerContext';
import { useCityLink } from '../context/ConfederationViewContext';
import { statePath } from '../utils/cityEconomyUi';
import { withReturnPath } from '../utils/cityReturnPath';
import { worldDirectoryReturn } from '../utils/worldDirectoryUi';

function useEngineerDirectoryLinks(simulationId, engineer) {
  const { pathname, search } = useLocation();
  const origin = pathname === `/simulations/${simulationId}/engineers`
    ? worldDirectoryReturn(pathname, search, engineer.id, 'engineer') : null;
  const { cityHref, canOpenCity } = useCityLink();
  const { isLoading } = useMultiplayer();
  const canOpenFactory = !isLoading && engineer.cityId != null && canOpenCity(engineer.workStateId);
  let factoryHref;
  if (canOpenFactory) {
    const [path, query] = cityHref(simulationId, engineer.cityId, engineer.workStateId).split('?');
    const params = new URLSearchParams(query);
    params.set('tab', 'factories');
    if (engineer.factoryId != null) params.set('factory', engineer.factoryId);
    else if (engineer.workplaceType === 'development') params.set('factory', `dev-${engineer.workplaceId}`);
    if (origin) params.set('from', origin);
    factoryHref = `${path}?${params}`;
  }
  return {
    canOpenFactory, factoryHref,
    stateHref: (id, tab) => withReturnPath(`${statePath(simulationId, id)}${tab ? `?tab=${tab}` : ''}`, origin)
  };
}

export default useEngineerDirectoryLinks;
