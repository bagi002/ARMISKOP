import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchDiplomacy, fetchStateRelations } from '../../api/simulationDiplomacyApi';
import { fetchSimulationById } from '../../api/simulationsApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import {
  buildDiplomaticRelation,
  buildDiplomaticStrengthTiles,
  resolveDiplomaticEyebrow,
  resolveViewerFocusState
} from '../../utils/diplomaticStateUi';
import { resolveDirectoryReturnPath } from '../../utils/cityReturnPath';
import { resolveMapReturnPath } from '../../utils/mapReturnContext';
import { ministryReturnPath } from '../../utils/diplomacyNavigationUi';
import { resolveStateColor, resolveStateInitials } from '../../utils/stateOverviewUi';
import EmbassyCard from '../embassy/EmbassyCard';
import NationalityCard from '../NationalityCard';
import StateOwnerChip from '../StateOwnerChip';
import { Chip, EmptyState, LoadingState, GameButton, GamePanel, SectionHeader, StatTile } from '../ui';

// Diplomatski pregled tudje drzave (REQ-SW-615 / REQ-SW-647): odnosi, ugovori, snaga i etnicki sastav.
function DiplomaticStateView() {
  const { simulationId, stateId } = useParams();
  const [searchParams] = useSearchParams();
  const mapReturnTo = resolveMapReturnPath(searchParams, simulationId);
  const statesPath = resolveDirectoryReturnPath(searchParams, simulationId, 'states') ?? `/simulations/${simulationId}/states`;
  const multiplayer = useMultiplayer();
  const [simulation, setSimulation] = useState(null);
  const [diplomacy, setDiplomacy] = useState(null);
  const [stateDiplomacy, setStateDiplomacy] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchSimulationById(simulationId),
      fetchDiplomacy(simulationId),
      fetchStateRelations(simulationId, stateId)
    ])
      .then(([sim, dip, stateDip]) => {
        if (!active) return;
        setSimulation(sim);
        setDiplomacy(dip);
        setStateDiplomacy(stateDip);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      });
    return () => {
      active = false;
    };
  }, [simulationId, stateId]);

  const target = useMemo(
    () => (simulation?.states ?? []).find((state) => Number(state.id) === Number(stateId)) ?? null,
    [simulation, stateId]
  );
  const focus = resolveViewerFocusState(multiplayer.ownedStates);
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

  if (error) {
    return (
      <EmptyState
        title="Drzava nije dostupna"
        message={error}
        action={<GameButton to={statesPath}>Nazad na drzave</GameButton>}
      />
    );
  }
  if (!simulation || !diplomacy) {
    return <LoadingState message="Ucitavanje diplomatskog pregleda..." />;
  }
  if (!target) {
    return (
      <EmptyState
        title="Drzava nije nadjena"
        message="Ova drzava vise nije u partiji."
        action={<GameButton to={statesPath}>Nazad na drzave</GameButton>}
      />
    );
  }

  const color = resolveStateColor(target);
  const ministryBack = ministryReturnPath(searchParams, simulationId);
  const myRelationsPath = focus
    ? `/simulations/${simulationId}/states/${focus.id}?tab=relations`
    : `/simulations/${simulationId}/diplomacy`;

  return (
    <div className="dossier-page diplomatic-state-page">
      <SectionHeader
        as="h1"
        eyebrow={resolveDiplomaticEyebrow()}
        title={target.name}
        description="Javni pregled: odnos prema tvojoj drzavi, sporazumi i snaga. Uredi i unutrasnji tabovi ostaju za tvoju drzavu i GM."
        actions={(
          <div className="diplomatic-state-actions">
            {mapReturnTo ? <GameButton variant="ghost" to={mapReturnTo}>Nazad na mapu</GameButton> : null}
            <GameButton variant="ghost" to={statesPath}>Drzave</GameButton>
            <GameButton variant="ghost" to={ministryBack ?? `/simulations/${simulationId}/diplomacy`}>{ministryBack ? 'Nazad na diplomatiju' : 'Diplomatija'}</GameButton>
            {focus ? <GameButton variant="primary" to={myRelationsPath}>Odnosi sa mojom</GameButton> : null}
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
              {target.confederationName ? <Chip tone="neutral">Clanica · {target.confederationName}</Chip> : null}
              {dipState ? <span className="diplomatic-state-rep">reputacija {Math.round(Number(dipState.reputation ?? 0))}</span> : null}
            </div>
            {target.confederationId ? (
              <p className="ui-muted">
                Clanica konfederacije{' '}
                <Link to={`/simulations/${simulationId}/states/${target.confederationId}`}>
                  {target.confederationName ?? 'konfederacija'}
                </Link>
              </p>
            ) : null}
          </div>
        </div>
      </GamePanel>

      <EmbassyCard key={stateId} simulationId={simulationId} hostId={stateId} />

      <section className="dossier-tiles" aria-label="Snaga drzave">
        {strengthTiles.map((tile) => (
          <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} tone={tile.tone} />
        ))}
      </section>

      <NationalityCard
        variant="tile"
        nationalities={stateDiplomacy?.nationalities}
        homeLabel="domaci"
        footnote={target.isConfederation ? 'Zbir stanovnistva republika clanica.' : undefined}
      />

      {relation ? (
        <GamePanel className={`diplomatic-state-relation is-${relation.tone}`}>
          <SectionHeader
            eyebrow="Odnos"
            title={`Prema ${relation.focusName}`}
            description="Vrijednost odnosa i aktivni sporazumi izmedju tvoje i ove drzave."
          />
          <div className="diplomatic-state-relation-row">
            <span className="diplomatic-state-relation-value">{relation.valueLabel}</span>
            <Chip tone={relation.tone}>{relation.levelLabel}</Chip>
          </div>
          <div className="diplomatic-state-treaties">
            {relation.treaties.length === 0 ? (
              <p className="ui-muted">Nema aktivnih sporazuma sa tvojom drzavom.</p>
            ) : (
              relation.treaties.map((treaty) => <Chip key={treaty.id} tone="blue">{treaty.label}</Chip>)
            )}
          </div>
        </GamePanel>
      ) : (
        <GamePanel>
          <EmptyState
            title="Nema tvoje drzave za odnos"
            message="Kad vodis drzavu, ovdje ces vidjeti odnos i sporazume prema njoj."
          />
        </GamePanel>
      )}
    </div>
  );
}

export default DiplomaticStateView;
