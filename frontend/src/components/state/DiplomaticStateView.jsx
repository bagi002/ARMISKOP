import WorldDirectoryScope from '../world/WorldDirectoryScope';
import { useMemo } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { buildDiplomaticStrengthTiles, resolveViewerFocusState } from '../../utils/diplomaticStateUi';
import { resolveWorldDirectoryReturn } from '../../utils/worldDirectoryUi';
import { resolveMapReturnPath } from '../../utils/mapReturnContext';
import { dossierReturnLabel, ministryReturnPath } from '../../utils/diplomacyNavigationUi';
import { resolveStateColor } from '../../utils/stateOverviewUi';
import { orderActiveFirst, readActiveState, resolveActiveState } from '../../utils/activeStateUi';
import useRetryableRecord from '../../hooks/useRetryableRecord';
import { screenRecords } from '../../utils/screenRecords';
import LoadFailureState from '../LoadFailureState';
import DiplomaticStateDesk from './DiplomaticStateDesk';
import { EmptyState, LoadingState, GameButton } from '../ui';
const FAILURE_TEXTS = {
  failed: { title: 'Država nije učitana' },
  missing: { title: 'Država nije nađena', message: 'Ova država više nije u partiji.' },
  denied: { title: 'Država nije dostupna' }
};

// Diplomatski pregled tudje drzave (REQ-SW-615 / REQ-SW-647): odnosi, ugovori, snaga i etnicki sastav.
function DiplomaticStateRecord({ simulationId, stateId }) {
  const [searchParams] = useSearchParams();
  const mapReturnTo = resolveMapReturnPath(searchParams, simulationId);
  const directory = resolveWorldDirectoryReturn(searchParams, simulationId);
  const statesPath = directory?.to ?? `/simulations/${simulationId}/states`;
  const multiplayer = useMultiplayer();
  const { record, error, isLoading, reload } = useRetryableRecord(screenRecords.foreignState(simulationId, stateId));
  const [simulation, diplomacy, stateDiplomacy] = record ?? [];

  const target = useMemo(
    () => (simulation?.states ?? []).find((state) => Number(state.id) === Number(stateId)) ?? null,
    [simulation, stateId]
  );
  // Ugao je država iz ?from=, pa ona izabrana u gornjoj traci (REQ-SW-1391).
  const { pathname } = useLocation();
  const { ownedStates } = multiplayer;
  const from = Number(searchParams.get('from'));
  const focus = useMemo(() => resolveViewerFocusState(orderActiveFirst(ownedStates ?? [], (ownedStates ?? []).find((state) => Number(state.id) === from)
    ?? resolveActiveState({ pathname, storedId: readActiveState(simulationId), ownedStates }))), [from, ownedStates, pathname, simulationId]);
  const dipState = useMemo(
    () => (diplomacy?.states ?? []).find((state) => Number(state.id) === Number(stateId)) ?? null,
    [diplomacy, stateId]
  );
  const strengthTiles = useMemo(() => buildDiplomaticStrengthTiles(target), [target]);

  // Povratak odakle je igrač došao, sa istim izborom: mapa, diplomatija ili spisak država.
  const ministryBack = ministryReturnPath(searchParams, simulationId);
  const backButton = (
    <GameButton variant="ghost" to={mapReturnTo ?? ministryBack ?? statesPath}>
      {mapReturnTo ? 'Nazad na mapu' : ministryBack ? dossierReturnLabel(ministryBack) : directory?.label ?? 'Nazad na države'}
    </GameButton>
  );
  if (error) {
    return <LoadFailureState error={error} texts={FAILURE_TEXTS} onRetry={reload} isRetrying={isLoading} action={backButton} />;
  }
  if (!record) {
    return <LoadingState message="Učitavanje diplomatskog pregleda…" />;
  }
  if (!target) {
    return (
      <EmptyState {...FAILURE_TEXTS.missing} action={backButton} />
    );
  }

  const color = resolveStateColor(target);
  const myRelationsPath = focus
    ? `/simulations/${simulationId}/states/${focus.id}?tab=relations`
    : `/simulations/${simulationId}/diplomacy`;

  // Uz drugu traku „Države“ i „Diplomatija“ već stoje kao odredišta, pa se tu nudi samo stvaran povratak.
  const back = (
    <>
      {mapReturnTo ? <GameButton size="small" variant="ghost" to={mapReturnTo}>Nazad na mapu</GameButton> : null}
      {directory ? <GameButton size="small" variant="ghost" to={statesPath}>{directory?.label ?? 'Države'}</GameButton> : null}
      {!ministryBack ? null : <GameButton size="small" variant="ghost" to={ministryBack ?? `/simulations/${simulationId}/diplomacy`}>{ministryBack ? dossierReturnLabel(ministryBack) : 'Diplomatija'}</GameButton>}
    </>
  );
  const ownRelations = focus ? <GameButton size="small" variant="secondary" to={myRelationsPath}>Odnosi sa mojom</GameButton> : null;
  return <DiplomaticStateDesk simulationId={simulationId} target={{ ...target, color }} focus={focus} strength={strengthTiles}
      reputation={dipState ? Math.round(Number(dipState.reputation ?? 0)) : null} nationalities={stateDiplomacy?.nationalities} back={back} actions={ownRelations} />;
}

function DiplomaticStateView() {
  const { simulationId, stateId } = useParams();
  return <WorldDirectoryScope record><DiplomaticStateRecord key={`${simulationId}/${stateId}`} simulationId={simulationId} stateId={stateId} /></WorldDirectoryScope>;
}

export default DiplomaticStateView;
