import { useId, useMemo } from 'react';
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { fetchDiplomacy } from '../api/simulationDiplomacyApi';
import { StyleScope } from '../components/komanda';
import RelationMatrix from '../components/diplomacy/RelationMatrix';
import WorldRelationsMap from '../components/diplomacy/WorldRelationsMap';
import TreatyList from '../components/diplomacy/TreatyList';
import { ErrorState, GameTabPanels, GameTabs, LoadingState } from '../components/ui';
import { useMultiplayer } from '../context/MultiplayerContext';
import useRetryableRecord from '../hooks/useRetryableRecord';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import useUiModule from '../hooks/useUiModule';
import { legacyDiplomacyHref, ministryStateHref } from '../utils/diplomacyNavigationUi';
import { stateNameMap } from '../utils/diplomacyUi';
import { publicDiplomacyForViewer, resolveWorldDiplomacyTab } from '../utils/worldDiplomacyUi';

const TABS = [{ key: 'matrix', label: 'Matrica odnosa' }, { key: 'treaties', label: 'Važeći sporazumi' }];
const DESK_TABS = [{ key: 'map', label: 'Karta odnosa' }, ...TABS];

function WorldDiplomacy({ simulationId, access }) {
  const groupId = useId();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const desk = useUiModule('worldDiplomacy');
  usePublishDeskShell(desk);
  const { record, error, isLoading, reload } = useRetryableRecord(
    () => fetchDiplomacy(simulationId, { publicOnly: true }), simulationId
  );
  const { states, relations, treaties } = useMemo(() => publicDiplomacyForViewer(record, access), [record, access]);
  const names = useMemo(() => stateNameMap(states), [states]);
  const tabs = desk ? DESK_TABS : TABS;
  const active = resolveWorldDiplomacyTab(params.get('tab'), desk);
  const stateHref = (id) => {
    const from = new URLSearchParams(params);
    from.set('tab', active === 'map' ? 'map' : 'matrix');
    from.set('state', id);
    return ministryStateHref(simulationId, id, Boolean(access.canUseGmTools), `${pathname}?${from}`);
  };
  const updateView = (params) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    for (const [key, value] of Object.entries(params)) next.set(key, value);
    return next;
  }, { replace: true });
  const openTab = (tab) => updateView({ tab });
  const selectState = (state) => updateView({ tab: 'map', state });

  return (
    <StyleScope active={desk} className={desk ? 'ks-world-diplomacy' : 'dossier-page'} data-tour="page-diplomacy">
      <header><h1>Odnosi i sporazumi</h1></header>
      <div className={desk ? 'ks-relations-nav' : undefined}>
        <GameTabs groupId={groupId} tabs={tabs} activeKey={active} onChange={openTab} label="Javna diplomatija" />
      </div>
      <GameTabPanels groupId={groupId} tabs={tabs} activeKey={active} className={active === 'map' ? 'ks-world-map-panel' : desk ? 'ks-plate ks-world-diplomacy-body' : undefined}>
        {error ? <ErrorState title="Javna diplomatija nije učitana" message={error.message} onRetry={reload} isRetrying={isLoading} /> :
          !record ? <LoadingState message="Učitavanje javnih odnosa…" /> :
            active === 'map' ? <WorldRelationsMap simulationId={simulationId} turnNumber={record.turnNumber} seat={access.player?.id}
              states={states} relations={relations} selectedId={params.get('state')} onSelect={selectState} stateHref={stateHref} /> :
            active === 'matrix' ? <RelationMatrix {...{ stateHref, states, relations }} selectedStateId={params.get('state')} /> :
              <TreatyList treaties={treaties} names={names} emptyText="Nema važećih javnih sporazuma između drugih država." />}
      </GameTabPanels>
    </StyleScope>
  );
}

function SimulationDiplomacyPage() {
  const { simulationId } = useParams();
  const [params] = useSearchParams();
  const access = useMultiplayer();
  const legacy = access.isLoading ? null : legacyDiplomacyHref(simulationId, params, access);
  return legacy ? <Navigate to={legacy} replace /> : <WorldDiplomacy simulationId={simulationId} access={access} />;
}

export default SimulationDiplomacyPage;
