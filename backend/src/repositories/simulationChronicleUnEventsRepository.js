import { all } from '../config/database.js';
import { listResolutionDecisionEvents, listResolutionProposalEvents } from './simulationChronicleUnResolutionEventsRepository.js';

// UN vesti za hroniku: clanstvo, zahtevi za prijem, rezolucije i MMF krediti (REQ-SW-272).
// Ulazak i izlazak iz UN imaju vaznost iznad svih ostalih dogadjaja (najvise 85), pa su uvek glavna vest.
const MEMBERSHIP_HEADLINE_IMPORTANCE = 100;
const MEMBERSHIP_IMPORTANCE = {
  joined: MEMBERSHIP_HEADLINE_IMPORTANCE,
  withdrawal: MEMBERSHIP_HEADLINE_IMPORTANCE,
  expulsion: MEMBERSHIP_HEADLINE_IMPORTANCE,
  admission_rejected: 60
};

function monthIndexSql(yearColumn, monthColumn) {
  return `(${yearColumn} * 12 + COALESCE(${monthColumn}, 1))`;
}

async function listMembershipEvents(simulationId, fromMonthIndex) {
  const rows = await all(
    `SELECT e.id, e.state_id, e.event_type, s.name AS state_name,
       (SELECT COUNT(*) FROM simulation_un_memberships m WHERE m.simulation_id = e.simulation_id) AS member_count
     FROM simulation_un_membership_events e
     LEFT JOIN simulation_states s ON s.id = e.state_id
     WHERE e.simulation_id = ? AND e.event_year IS NOT NULL AND ${monthIndexSql('e.event_year', 'e.event_month')} >= ?;`,
    [simulationId, fromMonthIndex]
  );
  return rows.map((row) => ({
    key: `un_membership:${row.id}`,
    type: row.event_type === 'joined' ? 'un_joined' : row.event_type === 'admission_rejected' ? 'un_admission_rejected' : 'un_left',
    category: 'un',
    importance: MEMBERSHIP_IMPORTANCE[row.event_type] ?? 60,
    payload: {
      state: { id: row.state_id, name: row.state_name },
      mode: row.event_type,
      memberCount: Number(row.member_count ?? 0)
    }
  }));
}

async function listMembershipRequestEvents(simulationId, fromMonthIndex) {
  const rows = await all(
    `SELECT r.id, r.state_id, s.name AS state_name
     FROM simulation_un_membership_requests r
     LEFT JOIN simulation_states s ON s.id = r.state_id
     WHERE r.simulation_id = ? AND r.requested_year IS NOT NULL
       AND ${monthIndexSql('r.requested_year', 'r.requested_month')} >= ?;`,
    [simulationId, fromMonthIndex]
  );
  return rows.map((row) => ({
    key: `un_membership_request:${row.id}`,
    type: 'un_membership_requested',
    category: 'un',
    importance: 40,
    payload: { requestId: Number(row.id), state: { id: row.state_id, name: row.state_name } }
  }));
}

function loanPayload(row) {
  return {
    loanId: Number(row.id),
    state: { id: row.to_state_id, name: row.state_name },
    principal: Number(row.principal_amount),
    interestPercent: Number(row.interest_percent ?? 0),
    installments: Number(row.installment_count),
    resolutionId: row.resolution_id === null ? null : Number(row.resolution_id),
    resolutionNumber: row.resolution_number === null ? null : Number(row.resolution_number)
  };
}

const LOAN_SELECT = `
  SELECT l.id, l.to_state_id, s.name AS state_name, l.principal_amount, l.interest_percent, l.installment_count,
    l.resolution_id, r.resolution_number, l.status
  FROM simulation_un_imf_loans l
  LEFT JOIN simulation_states s ON s.id = l.to_state_id
  LEFT JOIN simulation_un_resolutions r ON r.id = l.resolution_id
`;

// Odobreni MMF krediti: isplata (datum odobrenja) i odobren a neisplacen kredit (datum usvajanja rezolucije).
async function listImfLoanEvents(simulationId, fromMonthIndex) {
  const approved = await all(
    `${LOAN_SELECT} WHERE l.simulation_id = ? AND l.approved_year IS NOT NULL
       AND ${monthIndexSql('l.approved_year', 'l.approved_month')} >= ?;`,
    [simulationId, fromMonthIndex]
  );
  const unfunded = await all(
    `${LOAN_SELECT} WHERE l.simulation_id = ? AND l.status = 'unfunded' AND r.decided_year IS NOT NULL
       AND ${monthIndexSql('r.decided_year', 'r.decided_month')} >= ?;`,
    [simulationId, fromMonthIndex]
  );
  return [
    ...approved.map((row) => ({ key: `imf_loan_disbursed:${row.id}`, type: 'imf_loan_disbursed', category: 'un', importance: 50, payload: loanPayload(row) })),
    ...unfunded.map((row) => ({ key: `imf_loan_unfunded:${row.id}`, type: 'imf_loan_unfunded', category: 'un', importance: 45, payload: loanPayload(row) }))
  ];
}

// Predlog koji je odlucen u istom periodu objavljuje se samo kao ishod glasanja.
function dropDecidedProposals(proposals, decisions) {
  const decided = new Set(decisions.map((event) => event.payload.resolutionId));
  return proposals.filter((event) => !decided.has(event.payload.resolutionId));
}

function dropResolvedRequests(requests, membershipEvents) {
  const resolved = new Set(membershipEvents.filter((event) => event.type !== 'un_left').map((event) => event.payload.state.id));
  return requests.filter((event) => !resolved.has(event.payload.state.id));
}

async function listUnChronicleEvents(simulationId, fromMonthIndex) {
  const decisions = await listResolutionDecisionEvents(simulationId, fromMonthIndex);
  const proposals = await listResolutionProposalEvents(simulationId, fromMonthIndex);
  const membershipEvents = await listMembershipEvents(simulationId, fromMonthIndex);
  return [
    ...membershipEvents,
    ...dropResolvedRequests(await listMembershipRequestEvents(simulationId, fromMonthIndex), membershipEvents),
    ...dropDecidedProposals(proposals, decisions),
    ...decisions,
    ...(await listImfLoanEvents(simulationId, fromMonthIndex))
  ];
}

export { MEMBERSHIP_HEADLINE_IMPORTANCE, listUnChronicleEvents };
