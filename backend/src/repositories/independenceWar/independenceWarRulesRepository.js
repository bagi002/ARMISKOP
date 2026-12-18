import { all } from '../../config/database.js';
import { FOREIGN_ENTRY_ERROR_CODE } from '../../../../shared/diplomacy/independenceAidPolicy.js';
import { conflictError } from '../../services/warErrors.js';

// Pravila rata za nezavisnost i ustanka (Issue #398, REQ-SW-905). U takvom ratu smiju ratovati samo
// matica (konfederacija sa clanicama, odnosno ciljna drzava ustanka sa svojom KF) i pobunjene drzave
// protiv iste matice. Sve ostale drzave su trece: ne ulaze u rat, mogu samo slati pomoc (REQ-SW-907).

function ids(rows, key) {
  return rows.map((row) => Number(row[key])).filter((id) => Number.isInteger(id) && id > 0);
}

async function listMemberIds(confederationId) {
  return ids(await all('SELECT member_state_id FROM simulation_confederation_members WHERE confederation_state_id = ?;', [confederationId]), 'member_state_id');
}

async function buildSecessionRule(war, crisis) {
  const confederationId = Number(crisis.confederation_state_id);
  const rebels = await all(
    `SELECT c.republic_state_id FROM simulation_independence_crises c
     INNER JOIN simulation_wars w ON w.id = c.war_id
     WHERE c.simulation_id = ? AND c.confederation_state_id = ? AND c.status = 'war' AND w.status = 'active';`,
    [war.simulation_id, confederationId]
  );
  const allowed = new Set([confederationId, Number(crisis.republic_state_id), ...(await listMemberIds(confederationId)), ...ids(rebels, 'republic_state_id')]);
  return { warId: Number(war.id), warName: war.name, kind: 'secession', parentStateId: confederationId, rebelStateId: Number(crisis.republic_state_id), allowed };
}

async function buildUprisingRule(war, uprising) {
  const targetId = Number(uprising.target_state_id);
  const [membership] = await all('SELECT confederation_state_id FROM simulation_confederation_members WHERE member_state_id = ?;', [targetId]);
  const confederationIds = membership ? [Number(membership.confederation_state_id), ...(await listMemberIds(membership.confederation_state_id))] : [];
  const rebels = await all(
    `SELECT u.state_id FROM simulation_uprisings u INNER JOIN simulation_wars w ON w.id = u.war_id
     WHERE u.simulation_id = ? AND u.target_state_id = ? AND w.status = 'active';`,
    [war.simulation_id, targetId]
  );
  const allowed = new Set([targetId, Number(uprising.state_id), ...confederationIds, ...ids(rebels, 'state_id')]);
  return { warId: Number(war.id), warName: war.name, kind: 'uprising', parentStateId: targetId, rebelStateId: Number(uprising.state_id), allowed };
}

async function buildRule(war) {
  if (!war || war.status !== 'active') return null;
  const [crisis] = await all("SELECT * FROM simulation_independence_crises WHERE war_id = ? AND status = 'war' LIMIT 1;", [war.id]);
  if (crisis) return buildSecessionRule(war, crisis);
  const [uprising] = await all('SELECT * FROM simulation_uprisings WHERE war_id = ? ORDER BY id LIMIT 1;', [war.id]);
  return uprising ? buildUprisingRule(war, uprising) : null;
}

async function findIndependenceWarRule(warId) {
  const [war] = await all('SELECT id, simulation_id, name, status FROM simulation_wars WHERE id = ?;', [Number(warId)]);
  return buildRule(war);
}

// Svi aktivni ratovi za nezavisnost i ustanci simulacije: Map warId -> pravilo.
async function loadIndependenceWarRules(simulationId) {
  const wars = await all(
    `SELECT id, simulation_id, name, status FROM simulation_wars w
     WHERE w.simulation_id = ? AND w.status = 'active'
       AND (EXISTS (SELECT 1 FROM simulation_independence_crises c WHERE c.war_id = w.id AND c.status = 'war')
         OR EXISTS (SELECT 1 FROM simulation_uprisings u WHERE u.war_id = w.id))
     ORDER BY w.id;`,
    [simulationId]
  );
  const rules = new Map();
  for (const war of wars) {
    const rule = await buildRule(war);
    if (rule) rules.set(rule.warId, rule);
  }
  return rules;
}

async function isForeignToIndependenceWar(warId, stateId) {
  const rule = await findIndependenceWarRule(warId);
  return Boolean(rule) && !rule.allowed.has(Number(stateId));
}

// Zajednicka provjera svih ulazaka u zapocet rat (GM, premijer, poziv saveznika, UN).
async function ensureIndependenceWarEntryAllowed(warId, stateIds) {
  const rule = await findIndependenceWarRule(warId);
  if (!rule) return;
  const foreign = stateIds.map(Number).filter((stateId) => !rule.allowed.has(stateId));
  if (foreign.length === 0) return;
  throw conflictError(
    'U rat za nezavisnost ili ustanak ne ulaze trece drzave; mogu slati novac, naoruzanje i dobrovoljce zaracenoj strani.',
    FOREIGN_ENTRY_ERROR_CODE
  );
}

export { ensureIndependenceWarEntryAllowed, findIndependenceWarRule, isForeignToIndependenceWar, loadIndependenceWarRules };
