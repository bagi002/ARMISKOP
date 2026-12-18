import { normalizeMemberRules } from '../../../../shared/confederation/memberRulesPolicy.js';
import { all } from '../../config/database.js';
import { listConfederationRules, saveMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { countStateWeapons } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { notFoundError, validationError } from '../warErrors.js';

// Pravila konfederacije po republici (REQ-SW-611): premijer konfederacije (igrac koji je vodi ili GM) odredjuje
// smije li clanica u UN, smije li imati vojsku i najvise koliko vojski. Udio budzeta je doprinos clanice (REQ-SW-533).

async function loadConfederation(simulationIdValue, stateIdValue) {
  const simulationId = Number(simulationIdValue);
  const stateId = Number(stateIdValue);
  const [row] = await all('SELECT id, name, is_confederation FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  if (!row) throw notFoundError('Drzava nije pronadjena u ovoj simulaciji.', 'state_not_found');
  if (Number(row.is_confederation) !== 1) throw validationError('Pravila republika postoje samo za konfederaciju.', 'not_confederation');
  return { simulationId, confederation: { id: Number(row.id), name: row.name } };
}

async function getConfederationRulesRecord(simulationIdValue, stateIdValue) {
  const { simulationId, confederation } = await loadConfederation(simulationIdValue, stateIdValue);
  const members = [];
  for (const member of await listConfederationRules(simulationId, confederation.id)) {
    members.push({ ...member, weaponCounts: await countStateWeapons(simulationId, member.stateId) });
  }
  return { confederation, members };
}

// body: { members: [{ stateId, unAllowed, armyAllowed, armyLimit, weaponLimits?, universityControl? }] } - samo navedene clanice se mijenjaju.
async function updateConfederationRulesRecord(simulationIdValue, stateIdValue, body) {
  const { simulationId, confederation } = await loadConfederation(simulationIdValue, stateIdValue);
  const entries = Array.isArray(body?.members) ? body.members : null;
  if (!entries?.length) throw validationError('Posalji pravila bar jedne clanice.', 'invalid_rules');
  const current = new Map((await listConfederationRules(simulationId, confederation.id)).map((member) => [member.stateId, member]));
  const normalized = entries.map((entry) => {
    const memberId = Number(entry?.stateId);
    const existing = current.get(memberId);
    if (!existing) throw validationError('Drzava nije clanica ove konfederacije.', 'not_member');
    // Stav clanice (powerBias / independenceDesire) se ne zadaje rucno: ostaje sacuvana vrijednost (REQ-SW-669).
    const result = normalizeMemberRules({
      unAllowed: entry?.unAllowed,
      armyAllowed: entry?.armyAllowed,
      armyLimit: entry?.armyLimit,
      weaponLimits: entry?.weaponLimits,
      universityControl: entry?.universityControl,
      foreignAutonomy: entry?.foreignAutonomy,
      powerBias: existing.powerBias,
      independenceDesire: existing.independenceDesire
    });
    if (result.error) throw validationError(result.error, 'invalid_rules');
    return { memberId, rules: result.rules };
  });
  for (const { memberId, rules } of normalized) await saveMemberRules(simulationId, confederation.id, memberId, rules);
  return getConfederationRulesRecord(simulationId, confederation.id);
}

export { getConfederationRulesRecord, updateConfederationRulesRecord };
