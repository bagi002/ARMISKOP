import { all } from '../config/database.js';
import { buildResolutionDocument } from '../chronicle/chronicleResolutionDocument.js';
import { mapUnMeasuresByResolutionId } from './simulationUnMeasureRepository.js';
import { mapUnResolutionRulesByResolutionId } from './simulationUnResolutionRuleRepository.js';
import { mapUnSupersessionsByResolutionId } from './simulationUnSupersessionRepository.js';

// Predlozene i odlucene UN rezolucije za hroniku, sa ishodom glasanja (REQ-SW-238, REQ-SW-272)
// i celim tekstom usvojene rezolucije (REQ-SW-315).
const RESOLUTION_COLUMNS = `
  r.id, r.resolution_number, r.title, r.description, r.status, r.resolution_type, r.decided_year, r.decided_month,
  r.target_state_id, ts.name AS target_name,
  r.proposer_state_id, ps.name AS proposer_name, r.war_mandate_war_id, r.war_mandate_side, w.name AS war_name,
  CASE r.war_mandate_side WHEN 'A' THEN w.side_a_name WHEN 'B' THEN w.side_b_name END AS war_side_name,
  rep.resolution_number AS repeals_number,
  (SELECT COUNT(*) FROM simulation_un_resolution_votes v WHERE v.resolution_id = r.id AND v.vote = 'yes') AS yes_votes,
  (SELECT COUNT(*) FROM simulation_un_resolution_votes v WHERE v.resolution_id = r.id AND v.vote = 'no') AS no_votes
`;

const RESOLUTION_JOINS = `
  FROM simulation_un_resolutions r
  LEFT JOIN simulation_states ps ON ps.id = r.proposer_state_id
  LEFT JOIN simulation_states ts ON ts.id = r.target_state_id
  LEFT JOIN simulation_wars w ON w.id = r.war_mandate_war_id
  LEFT JOIN simulation_un_resolutions rep ON rep.id = r.repeals_resolution_id
`;

function resolutionKind(row) {
  if (row.war_mandate_side) return 'mandate';
  if (row.resolution_type === 'repeal') return 'repeal';
  return row.target_state_id ? 'targeted' : 'global';
}

function resolutionPayload(row) {
  return {
    resolutionId: Number(row.id),
    number: Number(row.resolution_number),
    title: row.title,
    kind: resolutionKind(row),
    proposer: { id: row.proposer_state_id, name: row.proposer_name },
    target: row.target_state_id ? { id: row.target_state_id, name: row.target_name } : null,
    war: row.war_mandate_war_id ? { id: row.war_mandate_war_id, name: row.war_name, sideName: row.war_side_name ?? `strana ${row.war_mandate_side}` } : null,
    repealsNumber: row.repeals_number === null || row.repeals_number === undefined ? null : Number(row.repeals_number),
    votes: { yes: Number(row.yes_votes ?? 0), no: Number(row.no_votes ?? 0) }
  };
}

const PROPOSAL_IMPORTANCE = { mandate: 50, targeted: 45, repeal: 35, global: 35 };
const ADOPTED_IMPORTANCE = { mandate: 72, targeted: 65, repeal: 50, global: 55 };
const REJECTED_IMPORTANCE = { mandate: 40, targeted: 30, repeal: 25, global: 25 };

async function listResolutionProposalEvents(simulationId, fromMonthIndex) {
  const rows = await all(
    `SELECT ${RESOLUTION_COLUMNS} ${RESOLUTION_JOINS}
     WHERE r.simulation_id = ? AND r.created_year IS NOT NULL
       AND (r.created_year * 12 + COALESCE(r.created_month, 1)) >= ?;`,
    [simulationId, fromMonthIndex]
  );
  return rows.map((row) => {
    const payload = resolutionPayload(row);
    return { key: `resolution_proposed:${row.id}`, type: 'resolution_proposed', category: 'un', importance: PROPOSAL_IMPORTANCE[payload.kind], payload };
  });
}

// MMF krediti rezolucije (REQ-SW-719): odredba "odobrava kredit", da tekst ne kaze da rezolucija nema odredbi.
async function mapImfLoansByResolutionId(simulationId) {
  const rows = await all(
    `SELECT loan.resolution_id, loan.principal_amount, loan.interest_percent, loan.installment_count, s.name AS to_state_name
     FROM simulation_un_imf_loans loan JOIN simulation_states s ON s.id = loan.to_state_id
     WHERE loan.simulation_id = ? AND loan.resolution_id IS NOT NULL ORDER BY loan.id;`,
    [simulationId]
  );
  const byResolution = new Map();
  rows.forEach((row) => {
    const key = Number(row.resolution_id);
    if (!byResolution.has(key)) byResolution.set(key, []);
    byResolution.get(key).push({
      toStateName: row.to_state_name, principalAmount: Number(row.principal_amount),
      interestPercent: Number(row.interest_percent), installmentCount: Number(row.installment_count)
    });
  });
  return byResolution;
}

async function loadAdoptedProvisions(simulationId, rows) {
  if (!rows.some((row) => row.status === 'adopted')) return () => ({});
  const [rules, measures, supersedes, imfLoans] = await Promise.all([
    mapUnResolutionRulesByResolutionId(simulationId),
    mapUnMeasuresByResolutionId(simulationId),
    mapUnSupersessionsByResolutionId(simulationId),
    mapImfLoansByResolutionId(simulationId)
  ]);
  return (id) => {
    const key = Number(id);
    return {
      rules: rules.get(key) ?? [], measures: measures.get(key) ?? [], supersedes: supersedes.get(key) ?? [], imfLoans: imfLoans.get(key) ?? []
    };
  };
}

// Rezolucije bez datuma odluke se preskacu.
async function listResolutionDecisionEvents(simulationId, fromMonthIndex) {
  const rows = await all(
    `SELECT ${RESOLUTION_COLUMNS} ${RESOLUTION_JOINS}
     WHERE r.simulation_id = ? AND r.status IN ('adopted', 'rejected')
       AND r.decided_year IS NOT NULL AND (r.decided_year * 12 + COALESCE(r.decided_month, 1)) >= ?;`,
    [simulationId, fromMonthIndex]
  );
  const provisions = await loadAdoptedProvisions(simulationId, rows);
  return rows.map((row) => {
    const adopted = row.status === 'adopted';
    const payload = { ...resolutionPayload(row), ...(adopted ? { document: buildResolutionDocument(row, provisions(row.id)) } : {}) };
    return {
      key: `resolution:${row.id}`,
      type: adopted ? 'resolution_adopted' : 'resolution_rejected',
      category: 'un',
      importance: (adopted ? ADOPTED_IMPORTANCE : REJECTED_IMPORTANCE)[payload.kind],
      payload
    };
  });
}

export { listResolutionDecisionEvents, listResolutionProposalEvents };
