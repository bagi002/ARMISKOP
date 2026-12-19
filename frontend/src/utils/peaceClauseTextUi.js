import { PEACE_WEAPON_CATEGORIES } from '../../../shared/peace/peaceClauseCatalog.js';

const formatMoney = (value) => `${Number(value ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 2 })} EUR`;
const formatKm2 = (value) => `${Number(value ?? 0).toLocaleString('sr-RS')} km2`;
const categoryLabel = (category) => PEACE_WEAPON_CATEGORIES[category] ?? category;

function participantName(participants, participantId) {
  return participants.find((participant) => Number(participant.id) === Number(participantId))?.stateName ?? `#${participantId}`;
}

// Sacuvana odredba nosi imena u parametrima; nacrt ih trazi medju ucesnicima.
function nameOf(clause, participants, entryKey, participantId) {
  return clause.parameters?.[entryKey]?.stateName ?? participantName(participants, participantId);
}

function durationText(clause) {
  const until = clause.parameters?.until;
  const months = clause.durationMonths ?? clause.parameters?.durationMonths;
  const untilText = until ? ` (do ${String(until.month).padStart(2, '0')}/${until.year})` : '';
  return `${months} mjeseci${untilText}`;
}

function memberName(clause, participants, confederationMembers) {
  if (clause.memberStateName) return clause.memberStateName;
  const confederation = participants.find((participant) => Number(participant.id) === Number(clause.confederationParticipantId));
  return (confederationMembers[confederation?.stateId] ?? []).find((member) => Number(member.stateId) === Number(clause.memberStateId))?.name
    ?? `#${clause.memberStateId}`;
}

function territorialActorName(clause, role, participants, confederationMembers) {
  const isFrom = role === 'from';
  const participantId = isFrom ? clause.fromParticipantId : clause.toParticipantId;
  const politicalName = (isFrom ? clause.fromStateName : clause.toStateName) || participantName(participants, participantId);
  const movement = clause.territoryMovements?.[0];
  let carrierName = isFrom ? movement?.fromStateName : movement?.toStateName;
  if (!carrierName) {
    const participant = participants.find((item) => Number(item.id) === Number(participantId));
    const carrierId = isFrom ? clause.fromTerritorialStateId : clause.toTerritorialStateId;
    carrierName = (confederationMembers[participant?.stateId] ?? []).find((member) => Number(member.stateId) === Number(carrierId))?.name;
  }
  return carrierName && carrierName !== politicalName ? `${politicalName} (teritorijalni nosilac: ${carrierName})` : politicalName;
}

function restorationText(clause) {
  const movements = clause.territoryMovements ?? [];
  if (!clause.id) return 'Poništavaju se neto teritorijalne promjene nastale u ovom ratu do potpisivanja.';
  if (movements.length === 0) return 'Nije bilo neto teritorijalnih promjena koje treba poništiti.';
  const details = movements.map((movement) => `${movement.fromStateName} vraća ${formatKm2(movement.amountKm2)} državi ${movement.toStateName}`);
  return `Poništene teritorijalne promjene: ${details.join('; ')}.`;
}

function territoryText(clause, participants, confederationMembers) {
  const from = territorialActorName(clause, 'from', participants, confederationMembers);
  const to = territorialActorName(clause, 'to', participants, confederationMembers);
  if (clause.amountKm2 === undefined && clause.mapCells?.length) {
    return `${from} prenosi ${clause.mapCells.length} izabranih ćelija sa mape državi ${to}.`;
  }
  const where = clause.selectionMode === 'cells' ? ' (ćelije izabrane na mapi)' : clause.mapAnchor ? ' (od izabrane tačke granice)' : '';
  return `${from} prenosi ${formatKm2(clause.amountKm2 ?? clause.amount)} državi ${to}${where}.`;
}

function reparationText(clause, participants) {
  const debtor = clause.fromStateName || participantName(participants, clause.debtorParticipantId);
  const creditor = clause.toStateName || participantName(participants, clause.creditorParticipantId);
  const progress = clause.status
    ? ` Preostalo ${formatMoney(clause.remainingAmount)}; ${clause.paidInstallments}/${clause.installmentCount} rata (${clause.status}).`
    : '';
  return `${debtor} plaća ${formatMoney(clause.totalAmount ?? clause.amount)} državi ${creditor} u ${clause.installmentCount} rata.${progress}`;
}

function stateRestorationText(clause, participants, confederationMembers) {
  const from = territorialActorName(clause, 'from', participants, confederationMembers);
  const restored = clause.toStateName || clause.restoredStateName || `#${clause.restoredStateId}`;
  const area = clause.amount ? ` (${formatKm2(clause.amount)})` : '';
  return `${from} ustupa ${clause.mapCells?.length ?? 0} ćelija${area} za obnovu države ${restored}; najveći grad postaje glavni.`;
}

const TEXT_BUILDERS = {
  general: (clause) => `${clause.title}: ${clause.description}`,
  territory_transfer: territoryText,
  territory_restoration: restorationText,
  state_restoration: stateRestorationText,
  reparation: reparationText,
  lump_sum_payment: (clause, participants) =>
    `${nameOf(clause, participants, 'payer', clause.payerParticipantId)} odmah isplaćuje ${formatMoney(clause.amount)} državi ${nameOf(clause, participants, 'payee', clause.payeeParticipantId)}.`,
  income_tribute: (clause, participants) => {
    const percent = clause.percent ?? clause.parameters?.percent;
    const paid = clause.obligationPaidAmount !== null && clause.obligationPaidAmount !== undefined ? ` Do sada plaćeno ${formatMoney(clause.obligationPaidAmount)}.` : '';
    return `${nameOf(clause, participants, 'debtor', clause.debtorParticipantId)} svaki potez plaća ${percent}% bruto prihoda državi ${nameOf(clause, participants, 'creditor', clause.creditorParticipantId)} tokom ${durationText(clause)}.${paid}`;
  },
  disarmament: (clause, participants) => {
    const parameters = clause.parameters ?? clause;
    const result = clause.parameters ? ` Uklonjeno ${parameters.removedQuantity} od ${parameters.totalQuantity} komada.` : '';
    return `${nameOf(clause, participants, 'state', clause.participantId)} uklanja ${parameters.percent}% komada kategorije ${categoryLabel(parameters.category)}.${result}`;
  },
  arms_limitation: (clause, participants) => {
    const parameters = clause.parameters ?? clause;
    return `${nameOf(clause, participants, 'state', clause.participantId)} smije imati najviše ${parameters.maxQuantity} komada kategorije ${categoryLabel(parameters.category)} tokom ${durationText(clause)}.`;
  },
  non_aggression: (clause, participants) =>
    `${nameOf(clause, participants, 'first', clause.firstParticipantId)} i ${nameOf(clause, participants, 'second', clause.secondParticipantId)} ne vode bitke niti ratove jedna protiv druge tokom ${durationText(clause)}.`,
  demilitarized_zone: (clause) => {
    const cellCount = clause.parameters?.cellCount ?? clause.mapCells?.length ?? 0;
    const area = clause.parameters?.areaKm2 ? `, ${formatKm2(clause.parameters.areaKm2)}` : '';
    return `${cellCount} ćelija${area} bez novih bitaka tokom ${durationText(clause)}.`;
  },
  confederation_withdrawal: (clause, participants, confederationMembers) => {
    const confederation = clause.confederationStateName || clause.fromStateName || participantName(participants, clause.confederationParticipantId);
    return `${memberName(clause, participants, confederationMembers)} istupa iz konfederacije ${confederation}.`;
  },
  confederation_territory_assign: (clause, participants) => {
    const confederation = clause.fromStateName || participantName(participants, clause.confederationParticipantId);
    const receiver = clause.toStateName || participantName(participants, clause.toParticipantId);
    const cells = clause.mapCells?.length ?? clause.parameters?.cellCount ?? 0;
    return `${confederation} ustupa federalnu teritoriju (${cells} ćelija) republici ${receiver}.`;
  }
};

function resolveClauseText(clause, participants = [], confederationMembers = {}) {
  const builder = TEXT_BUILDERS[clause.type];
  return builder ? builder(clause, participants, confederationMembers) : '';
}

export { participantName, resolveClauseText };
