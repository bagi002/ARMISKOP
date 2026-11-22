import { all } from '../config/database.js';
import { conflictError, notFoundError, validationError } from '../services/warErrors.js';

async function findPlainStateRow(simulationId, stateId) {
  const [stateRow] = await all(
    `
      SELECT id, name, territories, is_confederation
      FROM simulation_states
      WHERE simulation_id = ? AND id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL;
    `,
    [simulationId, stateId]
  );

  return stateRow ?? null;
}

function resolveOpposingStateIds(participantRows, sideKey) {
  const opposingSide = sideKey === 'A' ? 'B' : 'A';

  return new Set(
    participantRows
      .filter((participant) => participant.side === opposingSide && participant.status === 'active')
      .map((participant) => Number(participant.state_id))
      .filter((stateId) => stateId > 0)
  );
}

function ensureMemberIsNotEnemy(member, participantRows, sideKey, roleLabel, confederationName) {
  if (!resolveOpposingStateIds(participantRows, sideKey).has(member.stateId)) {
    return;
  }

  throw conflictError(
    `${roleLabel}: ${member.name} je aktivan ucesnik suprotne strane rata, pa njena teritorija ne moze biti nosilac za ${confederationName}.`,
    'territorial_actor_is_enemy'
  );
}

async function resolveTerritorialActor({
  simulationId,
  participantRow,
  participantRows,
  territorialStateId,
  membersByConfederationId,
  roleLabel
}) {
  if (participantRow.participant_type !== 'confederation') {
    return {
      stateId: Number(participantRow.state_id),
      name: participantRow.state_name_snapshot,
      isDelegated: false
    };
  }

  const members = membersByConfederationId.get(Number(participantRow.state_id)) ?? [];

  if (members.length === 0) {
    throw validationError(
      `${roleLabel}: konfederacija ${participantRow.state_name_snapshot} nema nijednu clanicu koja bi nosila teritoriju.`,
      'confederation_without_members'
    );
  }

  if (territorialStateId === null || territorialStateId === undefined) {
    throw validationError(
      `${roleLabel}: za konfederaciju ${participantRow.state_name_snapshot} mora se izabrati clanica koja nosi teritoriju.`,
      'territorial_actor_required'
    );
  }

  const member = members.find((entry) => entry.stateId === Number(territorialStateId));

  if (!member) {
    throw validationError(
      `${roleLabel}: izabrana drzava nije clanica konfederacije ${participantRow.state_name_snapshot}.`,
      'territorial_actor_not_member'
    );
  }

  ensureMemberIsNotEnemy(member, participantRows, participantRow.side, roleLabel, participantRow.state_name_snapshot);

  const stateRow = await findPlainStateRow(simulationId, member.stateId);

  if (!stateRow) {
    throw notFoundError(`${roleLabel}: teritorijalni nosilac nije pronadjen u ovoj simulaciji.`, 'state_not_found');
  }

  if (Number(stateRow.is_confederation) === 1) {
    throw validationError(
      `${roleLabel}: teritorijalni nosilac mora biti obicna drzava, a ne konfederacija.`,
      'territorial_actor_not_state'
    );
  }

  return { stateId: Number(stateRow.id), name: stateRow.name, isDelegated: true };
}

export { resolveTerritorialActor };
