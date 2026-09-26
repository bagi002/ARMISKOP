import { clauseTypeOptions, resolveParticipantName } from '../utils/peaceAgreementUi';

function formatMoney(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 2 })} EUR`;
}

function resolveMemberName(clause, participants, confederationMembers) {
  if (clause.memberStateName) return clause.memberStateName;
  const confederation = participants.find(
    (participant) => Number(participant.id) === Number(clause.confederationParticipantId)
  );
  return (confederationMembers[confederation?.stateId] ?? []).find(
    (member) => Number(member.stateId) === Number(clause.memberStateId)
  )?.name ?? `#${clause.memberStateId}`;
}

function resolveTerritorialActorName(clause, role, participants, confederationMembers) {
  const isFrom = role === 'from';
  const participantId = isFrom ? clause.fromParticipantId : clause.toParticipantId;
  const politicalName = (isFrom ? clause.fromStateName : clause.toStateName) ||
    resolveParticipantName(participants, participantId);
  const movement = clause.territoryMovements?.[0];
  let carrierName = isFrom ? movement?.fromStateName : movement?.toStateName;

  if (!carrierName) {
    const participant = participants.find((item) => Number(item.id) === Number(participantId));
    const carrierId = isFrom ? clause.fromTerritorialStateId : clause.toTerritorialStateId;
    carrierName = (confederationMembers[participant?.stateId] ?? []).find(
      (member) => Number(member.stateId) === Number(carrierId)
    )?.name;
  }

  return carrierName && carrierName !== politicalName
    ? `${politicalName} (teritorijalni nosilac: ${carrierName})`
    : politicalName;
}

function resolveRestorationText(clause) {
  const movements = clause.territoryMovements ?? [];
  if (!clause.id) return 'Ponistavaju se neto teritorijalne promene nastale u ovom ratu do potpisivanja.';
  if (movements.length === 0) return 'Nije bilo neto teritorijalnih promena koje treba ponistiti.';
  const details = movements.map((movement) =>
    `${movement.fromStateName} vraca ${Number(movement.amountKm2).toLocaleString('sr-RS')} km2 drzavi ${movement.toStateName}`
  );
  return `Ponistane teritorijalne promene: ${details.join('; ')}.`;
}

function resolveClauseText(clause, participants, confederationMembers) {
  if (clause.type === 'general') return `${clause.title}: ${clause.description}`;
  if (clause.type === 'territory_transfer') {
    const from = resolveTerritorialActorName(clause, 'from', participants, confederationMembers);
    const to = resolveTerritorialActorName(clause, 'to', participants, confederationMembers);
    return `${from} prenosi ${Number(clause.amountKm2 ?? clause.amount).toLocaleString('sr-RS')} km2 drzavi ${to}.`;
  }
  if (clause.type === 'territory_restoration') return resolveRestorationText(clause);
  if (clause.type === 'reparation') {
    const debtor = clause.fromStateName || resolveParticipantName(participants, clause.debtorParticipantId);
    const creditor = clause.toStateName || resolveParticipantName(participants, clause.creditorParticipantId);
    const progress = clause.status
      ? ` Preostalo ${formatMoney(clause.remainingAmount)}; ${clause.paidInstallments}/${clause.installmentCount} rata (${clause.status}).`
      : '';
    return `${debtor} placa ${formatMoney(clause.totalAmount ?? clause.amount)} drzavi ${creditor} u ${clause.installmentCount} rata.${progress}`;
  }

  const confederation = clause.confederationStateName || clause.fromStateName ||
    resolveParticipantName(participants, clause.confederationParticipantId);
  return `${resolveMemberName(clause, participants, confederationMembers)} istupa iz konfederacije ${confederation}.`;
}

function PeaceClauseList({ clauses, participants = [], confederationMembers = {}, onRemove = null }) {
  if (clauses.length === 0) return <p className="muted-text">Nema dodatnih odredbi.</p>;

  return (
    <ol className="peace-clause-list">
      {clauses.map((clause, index) => (
        <li key={clause.id ?? `${clause.type}-${index}`}>
          <div>
            <strong>{clause.typeLabel ?? clauseTypeOptions.find((option) => option.value === clause.type)?.label ?? `Odredba ${index + 1}`}</strong>
            <span>{resolveClauseText(clause, participants, confederationMembers)}</span>
          </div>
          {onRemove ? (
            <button type="button" className="button ghost" onClick={() => onRemove(index)}>Ukloni</button>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export default PeaceClauseList;
