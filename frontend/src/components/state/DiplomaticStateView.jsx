import useUiModule from '../../hooks/useUiModule';
import WorldDirectoryScope from '../world/WorldDirectoryScope';
import { useMemo } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { fetchDiplomacy, fetchStateRelations } from '../../api/simulationDiplomacyApi';
import { fetchSimulationById } from '../../api/simulationsApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import {
  buildDiplomaticRelation,
  buildDiplomaticStrengthTiles,
  resolveDiplomaticEyebrow,
  resolveViewerFocusState
} from '../../utils/diplomaticStateUi';
import { resolveWorldDirectoryReturn } from '../../utils/worldDirectoryUi';
import { resolveMapReturnPath } from '../../utils/mapReturnContext';
import { dossierReturnLabel, ministryReturnPath } from '../../utils/diplomacyNavigationUi';
import { resolveStateColor, resolveStateInitials } from '../../utils/stateOverviewUi';
import { orderActiveFirst, readActiveState, resolveActiveState } from '../../utils/activeStateUi';
import useRetryableRecord from '../../hooks/useRetryableRecord';
import EmbassyCard from '../embassy/EmbassyCard';
import LoadFailureState from '../LoadFailureState';
import NationalityCard from '../NationalityCard';
import StateOwnerChip from '../StateOwnerChip';
import DiplomaticStateDesk from './DiplomaticStateDesk';
import { Chip, EmptyState, LoadingState, GameButton, GamePanel, SectionHeader, StatTile } from '../ui';
const FAILURE_TEXTS = {
  failed: { title: 'Država nije učitana' },
  missing: { title: 'Država nije nađena', message: 'Ova država više nije u partiji.' },
  denied: { title: 'Država nije dostupna' }
};

// Diplomatski pregled tudje drzave (REQ-SW-615 / REQ-SW-647): odnosi, ugovori, snaga i etnicki sastav.
function DiplomaticStateRecord({ simulationId, stateId, desk }) {
  const [searchParams] = useSearchParams();
  const mapReturnTo = resolveMapReturnPath(searchParams, simulationId);
  const directory = resolveWorldDirectoryReturn(searchParams, simulationId);
  const statesPath = directory?.to ?? `/simulations/${simulationId}/states`;
  const multiplayer = useMultiplayer();
  const { record, error, isLoading, reload } = useRetryableRecord(() => Promise.all([
    fetchSimulationById(simulationId),
    fetchDiplomacy(simulationId, { publicOnly: true }),
    fetchStateRelations(simulationId, stateId)
  ]), `${simulationId}/${stateId}`);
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
  const relation = useMemo(
    () =>
      buildDiplomaticRelation({
        focusId: focus?.id,
        focusName: focus?.name,
        targetId: stateId,
        relations: diplomacy?.relations,
        treaties: diplomacy?.treaties
      }),
    [focus, stateId, diplomacy]
  );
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
      {directory || !desk ? <GameButton size="small" variant="ghost" to={statesPath}>{directory?.label ?? 'Države'}</GameButton> : null}
      {desk && !ministryBack ? null : <GameButton size="small" variant="ghost" to={ministryBack ?? `/simulations/${simulationId}/diplomacy`}>{ministryBack ? dossierReturnLabel(ministryBack) : 'Diplomatija'}</GameButton>}
    </>
  );
  const ownRelations = focus ? <GameButton size={desk ? 'small' : undefined} variant={desk ? 'secondary' : 'primary'} to={myRelationsPath}>Odnosi sa mojom</GameButton> : null;
  if (desk) {
    return <DiplomaticStateDesk simulationId={simulationId} target={{ ...target, color }} focus={focus} strength={strengthTiles}
      reputation={dipState ? Math.round(Number(dipState.reputation ?? 0)) : null} nationalities={stateDiplomacy?.nationalities} back={back} actions={ownRelations} />;
  }

  return (
    <div className="dossier-page diplomatic-state-page">
      <SectionHeader
        as="h1"
        eyebrow={resolveDiplomaticEyebrow()}
        title={target.name}
        description="Javni pregled: odnos prema tvojoj državi, sporazumi i snaga. Uredi i unutrašnji tabovi ostaju za tvoju državu i GM."
        actions={(
          <div className="diplomatic-state-actions">
            {back}
            {ownRelations}
          </div>
        )}
      />

      <GamePanel className="diplomatic-state-hero" style={{ '--state-color': color }}>
        <div className="diplomatic-state-identity">
          <span className="diplomatic-state-emblem" aria-hidden="true">{resolveStateInitials(target.name)}</span>
          <div className="diplomatic-state-meta">
            <div className="diplomatic-state-badges">
              <StateOwnerChip stateId={target.id} />
              {target.isConfederation ? <Chip tone="gold">Konfederacija</Chip> : null}
              {target.confederationName ? <Chip tone="neutral">Članica · {target.confederationName}</Chip> : null}
              {dipState ? <span className="diplomatic-state-rep">reputacija {Math.round(Number(dipState.reputation ?? 0))}</span> : null}
            </div>
            {target.confederationId ? (
              <p className="ui-muted">
                Članica konfederacije{' '}
                <Link to={`/simulations/${simulationId}/states/${target.confederationId}`}>
                  {target.confederationName ?? 'konfederacija'}
                </Link>
              </p>
            ) : null}
          </div>
        </div>
      </GamePanel>

      <EmbassyCard key={stateId} simulationId={simulationId} hostId={stateId} />

      <section className="dossier-tiles" aria-label="Snaga države">
        {strengthTiles.map((tile) => (
          <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />
        ))}
      </section>

      <NationalityCard
        variant="tile"
        nationalities={stateDiplomacy?.nationalities}
        homeLabel="domaći"
        footnote={target.isConfederation ? 'Zbir stanovništva republika članica.' : undefined}
      />

      {relation ? (
        <GamePanel className={`diplomatic-state-relation is-${relation.tone}`}>
          <SectionHeader
            eyebrow="Odnos"
            title={`Prema ${relation.focusName}`}
            description="Vrijednost odnosa i aktivni sporazumi između tvoje i ove države."
          />
          <div className="diplomatic-state-relation-row">
            <span className="diplomatic-state-relation-value">{relation.valueLabel}</span>
            <Chip tone={relation.tone}>{relation.levelLabel}</Chip>
          </div>
          <div className="diplomatic-state-treaties">
            {relation.treaties.length === 0 ? (
              <p className="ui-muted">Nema aktivnih sporazuma sa tvojom državom.</p>
            ) : (
              relation.treaties.map((treaty) => <Chip key={treaty.id} tone="blue">{treaty.label}</Chip>)
            )}
          </div>
        </GamePanel>
      ) : (
        <GamePanel>
          <EmptyState
            title="Nema tvoje države za odnos"
            message="Kad vodiš državu, ovdje ćeš vidjeti odnos i sporazume prema njoj."
          />
        </GamePanel>
      )}
    </div>
  );
}

function DiplomaticStateView() {
  const { simulationId, stateId } = useParams();
  const desk = useUiModule('worldDirectories');
  return <WorldDirectoryScope desk={desk} record><DiplomaticStateRecord key={`${simulationId}/${stateId}`} desk={desk} simulationId={simulationId} stateId={stateId} /></WorldDirectoryScope>;
}

export default DiplomaticStateView;
