import { all } from '../../config/database.js';
import { loadPassageMap } from '../diplomacy/diplomacyAccessRepository.js';

// Odnosi za kretanje (REQ-SW-348): neprijatelji i drzave na istoj strani aktivnih ratova (sa clanicama
// konfederacija), "svoje" drzave vojske: konfederacija = clanice, UN = clanice UN-a, i pravo prolaza
// iz sporazuma i saveza (REQ-SW-366). Rat sa vazecim prekidom vatre ne daje neprijatelje (REQ-SW-422),
// ista granica kao kod bitaka: potpisan najkasnije u tekucem potezu i vazi i za sledeci.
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
    all('SELECT id, is_confederation, is_un_entity FROM simulation_states WHERE simulation_id = ?;', [simulationId]),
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
  // Clanice konfederacije u ratu idu u ratu sa njom; vojska konfederacije koristi zbir.
  for (const [confederationId, members] of membersOf) {
    const confederationKey = String(confederationId);
    members.forEach((memberId) => {
      add(enemies, confederationId, enemies[String(memberId)] ?? []);
      if (enemies[confederationKey]) add(allies, confederationId, allies[String(memberId)] ?? []);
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

  return {
    relations: { enemies, allies, ownStates, passage },
    isConfederation: new Set(stateRows.filter((row) => Number(row.is_confederation) === 1).map((row) => Number(row.id))),
    isUnEntity: new Set(stateRows.filter((row) => Number(row.is_un_entity) === 1).map((row) => Number(row.id))),
    membersOf
  };
}

// Kome pripadaju celije koje vojska zauzme: drzava sama, konfederacija clanici sa najvise celija, UN nikome.
function createCaptureResolver(context, holderByCell) {
  const cellCount = new Map();
  holderByCell.forEach((holder) => cellCount.set(Number(holder), (cellCount.get(Number(holder)) ?? 0) + 1));
  return (stateId) => {
    const id = Number(stateId);
    if (context.isUnEntity.has(id)) return null;
    if (!context.isConfederation.has(id)) return id;
    const members = context.membersOf.get(id) ?? [];
    return [...members].sort((left, right) => (cellCount.get(right) ?? 0) - (cellCount.get(left) ?? 0) || left - right)[0] ?? null;
  };
}

export { createCaptureResolver, loadMovementRelations };
