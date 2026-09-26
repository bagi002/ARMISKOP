import { all } from '../config/database.js';
import { resolveActiveCeasefire } from '../combat/warLifecyclePolicy.js';
import { normalizePeaceAgreementRow } from '../models/warModel.js';

function groupRows(rows, foreignKey) {
  const grouped = new Map();

  for (const row of rows) {
    const id = Number(row[foreignKey]);
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(row);
  }

  return grouped;
}

async function listPeaceAgreements(warId) {
  const agreementRows = await all(
    'SELECT * FROM simulation_war_peace_agreements WHERE war_id = ? ORDER BY signed_turn_number DESC, id DESC;',
    [warId]
  );

  if (agreementRows.length === 0) return [];

  const [partyRows, clauseRows, territoryMovementRows] = await Promise.all([
    all(
      `SELECT p.* FROM simulation_war_peace_parties p
       INNER JOIN simulation_war_peace_agreements a ON a.id = p.agreement_id
       WHERE a.war_id = ? ORDER BY p.id ASC;`,
      [warId]
    ),
    all(
      `SELECT c.*,
        r.installment_amount AS reparation_installment_amount,
        r.remaining_amount,
        r.paid_installments,
        r.status AS reparation_status
       FROM simulation_war_peace_clauses c
       INNER JOIN simulation_war_peace_agreements a ON a.id = c.agreement_id
       LEFT JOIN simulation_war_peace_reparations r ON r.clause_id = c.id
       WHERE a.war_id = ? ORDER BY c.agreement_id ASC, c.sequence_number ASC;`,
      [warId]
    ),
    all(
      `SELECT movement.*
       FROM simulation_war_peace_territory_movements movement
       WHERE movement.war_id = ?
       ORDER BY movement.agreement_id ASC, movement.clause_id ASC, movement.movement_sequence ASC;`,
      [warId]
    )
  ]);
  const partiesByAgreementId = groupRows(partyRows, 'agreement_id');
  const clausesByAgreementId = groupRows(clauseRows, 'agreement_id');
  const territoryMovementsByClauseId = groupRows(territoryMovementRows, 'clause_id');

  return agreementRows.map((agreementRow) => {
    const agreementId = Number(agreementRow.id);
    return normalizePeaceAgreementRow(
      agreementRow,
      partiesByAgreementId.get(agreementId) ?? [],
      clausesByAgreementId.get(agreementId) ?? [],
      territoryMovementsByClauseId
    );
  });
}

function findActiveCeasefire(agreements, currentTurnNumber) {
  return resolveActiveCeasefire(agreements, currentTurnNumber);
}

export { findActiveCeasefire, listPeaceAgreements };
