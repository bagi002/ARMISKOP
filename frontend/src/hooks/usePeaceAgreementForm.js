import { SECESSION_BORDER_CLAUSES } from '../../../shared/confederation/index.js';
import { useMemo, useState } from 'react';
import useSimulationMapRecord from './useSimulationMapRecord';
import { resolvePeaceAgreementConsequences } from '../utils/peaceAgreementUi';
import { buildPeaceMapContext, projectPeaceTerritory, resolvePeaceOpposition } from '../utils/peaceTerritoryUi';
import { describeExchange, simulateClauseTransfers, summarizeTerritoryBalance } from '../utils/peaceTerritoryBalanceUi';
import { resolveClauseCarrierStateId } from '../utils/peaceTerritorySelectionUi';
import { countUnassignedCells } from '../utils/peaceTerritoryMapUi';
import { bodyToPeaceForm } from '../utils/peaceNegotiationUi';

const INITIAL_DRAFT = {
  name: '',
  description: '',
  scope: 'partial',
  ceasefireDurationMonths: 6,
  territorialPrinciple: 'exchange',
  secessionOutcome: ''
};

// Stanje forme mirovnog sporazuma i sve izvedene posledice (REQ-SW-134..139).
// initialBody (REQ-SW-609): uslovi tekuce runde pregovora, pa kontra-ponuda pocinje od njih.
function usePeaceAgreementForm({ simulationId, war, sides, activeBattles, confederationMembers, initialBody = null }) {
  const crisis = war.independenceCrisis;
  const [initial] = useState(() => bodyToPeaceForm(initialBody));
  const [draft, setDraft] = useState(() => {
    const value = initial?.draft ?? INITIAL_DRAFT;
    return crisis && value.scope === 'partial' ? { ...value, scope: 'comprehensive' } : value;
  });
  const [selectedSignatories, setSignatoryIds] = useState(initial?.signatoryIds ?? []);
  const [exitingIds, setExitingIds] = useState(initial?.exitingIds ?? []);
  const [selectedClauses, setClauses] = useState(initial?.clauses ?? []);
  const [occupationDecisions, setOccupationDecisions] = useState(initial?.occupationDecisions ?? []);
  const mapState = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildPeaceMapContext(mapState.record), [mapState.record]);

  const activeParticipants = useMemo(
    () => [...sides.A.participants, ...sides.B.participants].filter((participant) => participant.status === 'active'),
    [sides]
  );
  const signatoryIds = crisis
    ? activeParticipants.filter(({ stateId }) => [crisis.confederationStateId, crisis.republicStateId].includes(stateId)).map(({ id }) => id)
    : selectedSignatories;
  const clauses = crisis
    ? selectedClauses.filter((clause) => draft.scope !== 'ceasefire' && !SECESSION_BORDER_CLAUSES.has(clause.type))
    : selectedClauses;
  const consequences = resolvePeaceAgreementConsequences({
    draft, activeParticipants, sides, activeBattles, signatoryIds, exitingIds, clauses
  });
  const principle = consequences.isCeasefire ? null : crisis ? 'status_quo_ante' : draft.territorialPrinciple;
  const effectiveDecisions = crisis ? [] : occupationDecisions;
  const hasPoliticalOutcome = !crisis || consequences.isCeasefire || Boolean(draft.secessionOutcome);
  const exitingKey = consequences.effectiveExitingIds.join(',');
  const settledKey = consequences.isCeasefire ? '' : consequences.affectedBattles.map((battle) => battle.id).join(',');
  const { willEndWar } = consequences;
  const opposition = useMemo(
    () => resolvePeaceOpposition({
      war, confederationMembers, exitingIds: exitingKey ? exitingKey.split(',').map(Number) : [], willEndWar
    }),
    [war, confederationMembers, exitingKey, willEndWar]
  );
  const projection = useMemo(
    () => projectPeaceTerritory(context, {
      opposition, principle, decisions: effectiveDecisions, settledBattleIds: settledKey ? settledKey.split(',').map(Number) : []
    }),
    [context, opposition, principle, effectiveDecisions, settledKey]
  );
  const clauseProjection = useMemo(
    () => simulateClauseTransfers({
      context, holders: projection.holders, officials: projection.officials, clauses, participants: activeParticipants
    }),
    [context, projection, clauses, activeParticipants]
  );
  const cellKm2 = context?.map.cellKm2 ?? 0;
  const territoryBalance = context
    ? summarizeTerritoryBalance({ projection, clauseMoves: clauseProjection.moves, cellKm2 })
    : [];
  const exchange = principle === 'exchange' ? describeExchange(projection.plan, { A: war.sideAName, B: war.sideBName }, cellKm2) : null;
  const carrierOf = (clause, role) => resolveClauseCarrierStateId(activeParticipants, clause, role);
  const clauseLocals = clauseProjection.moves.flatMap((entry) => entry?.locals ?? []);
  const mapInfo = { status: mapState.status, record: mapState.record, context };

  const updateDraft = (field, value) => setDraft((current) => ({ ...current, [field]: value }));
  const toggleId = (setter) => (participantId) => setter((currentIds) => (currentIds.includes(participantId)
    ? currentIds.filter((entry) => entry !== participantId)
    : [...currentIds, participantId]));

  const unassignedCells = principle ? countUnassignedCells(projection.results) : 0;
  const canSubmit = draft.name.trim().length > 0 && consequences.hasBothSideSignatories
    && consequences.clausesHaveSigningActors && consequences.hasValidConsequence && unassignedCells === 0 && hasPoliticalOutcome;

  const buildPayload = () => ({
    name: draft.name.trim(),
    description: draft.description.trim(),
    scope: draft.scope,
    ...(crisis && !consequences.isCeasefire ? { secessionOutcome: draft.secessionOutcome } : {}),
    signatoryParticipantIds: signatoryIds,
    exitingParticipantIds: draft.scope === 'partial' ? exitingIds : [],
    ceasefireDurationMonths: consequences.isCeasefire ? Number(draft.ceasefireDurationMonths) : null,
    territorialPrinciple: principle,
    occupationDecisions: principle ? effectiveDecisions : [],
    clauses
  });

  return {
    crisis,
    hasPoliticalOutcome,
    draft,
    updateDraft,
    signatoryIds,
    toggleSignatory: toggleId(setSignatoryIds),
    exitingIds,
    toggleExiting: toggleId(setExitingIds),
    clauses,
    setClauses,
    occupationDecisions,
    setOccupationDecisions,
    activeParticipants,
    consequences,
    principle,
    map: mapInfo,
    projection,
    exchange,
    territoryBalance,
    unassignedCells,
    territoryMap: {
      map: mapInfo,
      holders: clauseProjection.holders,
      officials: clauseProjection.officials,
      reserved: projection.reserved ?? new Set(),
      participants: activeParticipants,
      carrierOf,
      clauseLocals
    },
    carrierOf,
    canSubmit,
    buildPayload
  };
}

export default usePeaceAgreementForm;
