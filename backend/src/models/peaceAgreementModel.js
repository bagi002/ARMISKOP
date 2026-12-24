import { parseJson } from './simulationMapModel.js';

const peaceScopeLabels = {
  partial: 'Djelimični sporazum',
  comprehensive: 'Sveobuhvatni sporazum',
  ceasefire: 'Privremeni prekid vatre'
};

const peaceClauseLabels = {
  general: 'Opšta odredba (stari zapis)',
  territory_transfer: 'Korekcija teritorije',
  territory_restoration: 'Poništavanje teritorijalnih promjena',
  state_restoration: 'Obnova države',
  reparation: 'Novčana reparacija u ratama',
  lump_sum_payment: 'Jednokratna isplata',
  income_tribute: 'Danak iz prihoda',
  disarmament: 'Razoružanje',
  arms_limitation: 'Ograničenje naoružanja',
  non_aggression: 'Pakt o nenapadanju',
  demilitarized_zone: 'Demilitarizovana zona',
  confederation_withdrawal: 'Istupanje iz konfederacije',
  confederation_territory_assign: 'Raspodjela federalne teritorije'
};

const territorialPrincipleLabels = {
  exchange: 'Razgraničenje razmjenom',
  manual: 'Ručno razgraničenje na mapi',
  uti_possidetis: 'Zadržavanje osvojenog (uti possidetis)',
  status_quo_ante: 'Povratak okupiranog (status quo ante)'
};

const zoneDecisionLabels = { annex: 'Pripojeno držaocu', return: 'Vraćeno zvaničnoj državi', ally_return: 'Vraćeno savezniku' };

const toNumberOrNull = (value) => (value === null || value === undefined ? null : Number(value));

function normalizeTerritoryMovementRow(row) {
  return {
    id: Number(row.id),
    kind: row.movement_kind,
    sequenceNumber: Number(row.movement_sequence),
    fromStateId: Number(row.from_state_id),
    toStateId: Number(row.to_state_id),
    fromStateName: row.from_state_name_snapshot,
    toStateName: row.to_state_name_snapshot,
    amountKm2: Number(row.amount),
    mapCells: parseJson(row.map_cells, [])
  };
}

function normalizeZoneSettlementRow(row) {
  return {
    id: Number(row.id),
    holderStateId: Number(row.holder_state_id),
    officialStateId: Number(row.official_state_id),
    holderStateName: row.holder_name_snapshot,
    officialStateName: row.official_name_snapshot,
    kind: row.settlement_kind ?? 'occupation',
    decision: row.decision,
    decisionLabel: zoneDecisionLabels[row.settlement_kind === 'ally_return' ? 'ally_return' : row.decision] ?? row.decision,
    cellCount: Number(row.cell_count),
    amountKm2: Number(row.amount_km2),
    mapCells: parseJson(row.map_cells, [])
  };
}

function normalizePeaceClauseRow(row, territoryMovementRows = []) {
  const amount = toNumberOrNull(row.amount);
  const type = row.clause_kind ?? row.clause_type;

  return {
    id: Number(row.id),
    sequenceNumber: Number(row.sequence_number),
    type,
    typeLabel: peaceClauseLabels[type] ?? type,
    title: row.title ?? '',
    description: row.description ?? '',
    fromParticipantId: toNumberOrNull(row.from_participant_id),
    toParticipantId: toNumberOrNull(row.to_participant_id),
    fromStateName: row.from_state_name_snapshot ?? '',
    toStateName: row.to_state_name_snapshot ?? '',
    amount,
    amountKm2: type === 'territory_transfer' ? amount : null,
    totalAmount: type === 'reparation' ? amount : null,
    installmentCount: toNumberOrNull(row.installment_count),
    installmentAmount: toNumberOrNull(row.reparation_installment_amount),
    remainingAmount: toNumberOrNull(row.remaining_amount),
    paidInstallments: toNumberOrNull(row.paid_installments),
    status: row.reparation_status ?? null,
    confederationParticipantId: toNumberOrNull(row.confederation_participant_id),
    confederationStateName: row.from_state_name_snapshot ?? '',
    memberStateId: toNumberOrNull(row.member_state_id),
    memberStateName: row.member_state_name_snapshot ?? '',
    selectionMode: row.map_cells ? 'cells' : 'border',
    mapCells: parseJson(row.map_cells, []),
    parameters: parseJson(row.parameters, null),
    obligationPaidAmount: toNumberOrNull(row.obligation_paid_amount),
    territoryMovements: territoryMovementRows.map(normalizeTerritoryMovementRow)
  };
}

function normalizePeaceAgreementRow(row, partyRows, clauseRows = [], territoryMovementsByClauseId = new Map(), zoneRows = []) {
  const parties = partyRows.map((party) => ({
    id: Number(party.id),
    participantId: Number(party.participant_id),
    side: party.side,
    stateName: party.state_name_snapshot,
    role: party.role
  }));
  const scope = row.agreement_type ?? row.scope;
  const principle = row.territorial_principle ?? null;

  return {
    id: Number(row.id),
    warId: Number(row.war_id),
    name: row.name,
    description: row.description ?? '',
    scope,
    scopeLabel: peaceScopeLabels[scope] ?? scope,
    territorialPrinciple: principle,
    territorialPrincipleLabel: principle ? territorialPrincipleLabels[principle] ?? principle : null,
    signedTurnNumber: Number(row.signed_turn_number),
    signedYear: Number(row.signed_year),
    signedMonth: Number(row.signed_month),
    ceasefireDurationMonths: toNumberOrNull(row.ceasefire_duration_months),
    ceasefireUntilTurnNumber: toNumberOrNull(row.ceasefire_until_turn_number),
    ceasefireUntilYear: toNumberOrNull(row.ceasefire_until_year),
    ceasefireUntilMonth: toNumberOrNull(row.ceasefire_until_month),
    endedWar: Boolean(Number(row.ended_war ?? 0)),
    signatories: parties.filter((party) => party.role === 'signatory'),
    exitedParticipants: parties.filter((party) => party.role === 'exit'),
    clauses: clauseRows.map((clause) => normalizePeaceClauseRow(
      clause,
      territoryMovementsByClauseId.get(Number(clause.id)) ?? []
    )),
    zoneSettlements: zoneRows.map(normalizeZoneSettlementRow),
    createdAt: row.created_at
  };
}

export { normalizePeaceAgreementRow };
