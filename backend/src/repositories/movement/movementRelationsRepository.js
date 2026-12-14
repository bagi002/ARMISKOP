import { all } from '../../config/database.js';
import { listConfederationUprisings } from '../confederation/uprisingConfederationRepository.js';
import { loadPassageMap } from '../diplomacy/diplomacyAccessRepository.js';
import { loadExileJurisdictions } from '../exile/exileJurisdictionRepository.js';

// Odnosi za kretanje (REQ-SW-348): neprijatelji i drzave na istoj strani aktivnih ratova (sa clanicama
// konfederacija), "svoje" drzave vojske: konfederacija = clanice, UN = clanice UN-a, i pravo prolaza
// iz sporazuma i saveza (REQ-SW-366). Rat sa vazecim prekidom vatre ne daje neprijatelje (REQ-SW-422),
// ista granica kao kod bitaka: potpisan najkasnije u tekucem potezu i vazi i za sledeci.
// Rat koji clanica vodi sama nije rat konfederacije (REQ-SW-771): ona dobija neprijatelje samo iz svojih ratova.
const CEASEFIRE_WARS = `SELECT a.war_id FROM simulation_war_peace_agreements a INNER JOIN simulations s ON s.id = a.simulation_id
  WHERE a.simulation_id = ? AND a.agreement_type = 'ceasefire' AND a.signed_turn_number <= s.turn_number
    AND a.ceasefire_until_turn_number > s.turn_number`;

async function loadMovementRelations(simulationId) {
  const [participants, memberRows, stateRows, unRows] = await Promise.all([
    all(
      `SELECT p.war_id, p.side, p.state_id FROM simulation_war_participants p
       INNER JOIN simulation_wars w ON w.id = p.war_id
       WHERE p.simulation_id = ? AND w.status = 'active' AND p.status = 'active' AND p.state_id IS NOT NULL
         AND p.war_id NOT IN (${CEASEFIRE_WARS});`,
      [simulationId, simulationId]
    ),
    all(
      `SELECT m.confederation_state_id, m.member_state_id FROM simulation_confederation_members m
       INNER JOIN simulation_states s ON s.id = m.confederation_state_id WHERE s.simulation_id = ?;`,
      [simulationId]
    ),
    all('SELECT id, is_confederation, is_un_entity FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL;', [simulationId]),
    all('SELECT state_id FROM simulation_un_memberships WHERE simulation_id = ?;', [simulationId])
  ]);

  const membersOf = new Map();
  memberRows.forEach((row) => {
    const key = Number(row.confederation_state_id);
    if (!membersOf.has(key)) membersOf.set(key, []);
    membersOf.get(key).push(Number(row.member_state_id));
  });
  const expand = (stateId) => [Number(stateId), ...(membersOf.get(Number(stateId)) ?? [])];

  const sides = new Map();
  participants.forEach((row) => {
    const key = `${row.war_id}:${row.side}`;
    if (!sides.has(key)) sides.set(key, new Set());
    expand(row.state_id).forEach((stateId) => sides.get(key).add(stateId));
  });

  const enemies = {};
  const allies = {};
  const add = (map, stateId, others) => {
    const key = String(stateId);
    map[key] = [...new Set([...(map[key] ?? []), ...others])];
  };
  for (const [key, members] of sides) {
    const [warId, side] = key.split(':');
    const opposite = sides.get(`${warId}:${side === 'A' ? 'B' : 'A'}`) ?? new Set();
    members.forEach((stateId) => {
      add(enemies, stateId, [...opposite]);
      add(allies, stateId, [...members].filter((other) => other !== stateId));
    });
  }

  const unMembers = unRows.map((row) => Number(row.state_id));
  const ownStates = {};
  stateRows.forEach((row) => {
    const id = Number(row.id);
    if (Number(row.is_un_entity) === 1) ownStates[String(id)] = [id, ...unMembers];
    else if (Number(row.is_confederation) === 1) ownStates[String(id)] = expand(id);
    else ownStates[String(id)] = [id];
  });

  const passage = await loadPassageMap(simulationId);
  // Pravo prolaza dato konfederaciji vazi i za vojske njenih clanica (povlacenje posle nezavisnosti).
  for (const [confederationId, members] of membersOf) {
    const owners = passage[String(confederationId)] ?? [];
    if (!owners.length) continue;
    members.forEach((memberId) => {
      const key = String(memberId);
      passage[key] = [...new Set([...(passage[key] ?? []), ...owners])];
    });
  }

  // Ustanak protiv clanice u kome konfederacija ne ucestvuje (REQ-SW-771): njena vojska smije kroz teritoriju
  // ustanika, ali je ne zauzima jer nema rata sa njima.
  for (const uprising of await listConfederationUprisings(simulationId, { activeOnly: true })) {
    const key = String(uprising.confederationId);
    const rebelId = Number(uprising.rebelId);
    if (!uprising.stillOpposed || (enemies[key] ?? []).includes(rebelId)) continue;
    add(passage, key, [rebelId]);
  }

  const confederationOf = new Map();
  for (const [confederationId, members] of membersOf) {
    members.forEach((memberId) => confederationOf.set(Number(memberId), Number(confederationId)));
  }

  const unIds = stateRows.filter((row) => Number(row.is_un_entity) === 1).map((row) => Number(row.id));
  // Gerila vlade u egzilu se krece po drzavi jurisdikcije (REQ-SW-698); utociste ide kroz prolaz (REQ-SW-700).
  const guerrillaHosts = {};
  (await loadExileJurisdictions(simulationId)).jurisdictionOf.forEach((hostId, exileId) => {
    if (hostId !== null) guerrillaHosts[String(exileId)] = [Number(hostId)];
  });
  return {
    // freeMapStates: UN smije na cijelu mapu; borba samo po mandatu (REQ-SW-555).
    relations: { enemies, allies, ownStates, passage, freeMapStates: unIds, guerrillaHosts },
    isConfederation: new Set(stateRows.filter((row) => Number(row.is_confederation) === 1).map((row) => Number(row.id))),
    isUnEntity: new Set(unIds),
    membersOf,
    confederationOf
  };
}

// Kome pripadaju celije koje vojska zauzme: drzava sama, konfederacija privremeno sebi (REQ-SW-527), UN nikome.
// Clanica u ratu konfederacije ne drzi plijen — federalizeCaptureChanges preusmjerava na konfederaciju.
function createCaptureResolver(context) {
  return (stateId) => {
    const id = Number(stateId);
    if (context.isUnEntity.has(id)) return null;
    return id;
  };
}

export { createCaptureResolver, loadMovementRelations };
