import {
  SECESSION_COALITION, assessSecessionChance, isSecessionCoordinator, listLoyalMemberIds, planSecessionCoordination
} from '../../../../shared/confederation/index.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import {
  listOutsideStates, listPlayerStateIds, listSecessionPactPartnerIds
} from '../../repositories/confederation/secessionCoalitionRepository.js';
import { listLobbyRepublicIds } from '../../repositories/confederation/secessionLobbyRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { loadOwnArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { applyMemberStanceDelta } from './memberStanceService.js';
import { offerSecessionPactToPlayer, pactKey, pactNote } from './secessionPactOffer.js';

// Uskladjeno otcjepljenje AI republike (Issue #338, REQ-SW-860..864): sansa sa saveznicima i stranom podrskom,
// odlaganje usamljenog proglasenja i lobiranje kod drugih republika i stranih drzava dok republika ceka.

async function loadSecessionCoalition(world, membership) {
  const { simulationId, stateId } = world;
  const confederationId = Number(membership.confederationId);
  const members = await listConfederationRules(simulationId, confederationId);
  const pacts = await listSecessionPactPartnerIds(simulationId, confederationId, stateId);
  const points = await loadOwnArmyPoints(simulationId);
  const players = await listPlayerStateIds(simulationId);
  const pointsOf = (id) => points.get(Number(id)) ?? 0;
  const partners = members
    .filter((member) => member.stateId !== Number(stateId) && member.independenceDesire >= SECESSION_COALITION.partnerDesireMin)
    .map((member) => ({
      stateId: member.stateId, name: member.name, independenceDesire: member.independenceDesire,
      pact: pacts.has(member.stateId), player: players.has(member.stateId), points: pointsOf(member.stateId)
    }));
  const partnerIds = new Set(partners.map((partner) => partner.stateId));
  const loyalIds = [confederationId, ...listLoyalMemberIds(members, stateId)].filter((id) => !partnerIds.has(id));
  const insiders = [confederationId, Number(stateId), ...members.map((member) => member.stateId),
    ...await listLobbyRepublicIds(simulationId, confederationId, stateId)];
  const foreign = (await listOutsideStates(simulationId, insiders))
    .map((entry) => ({ ...entry, relation: world.relationOf(stateId, entry.stateId) }));
  return {
    partners,
    foreign,
    republicPoints: pointsOf(stateId),
    federalPoints: loyalIds.reduce((sum, id) => sum + pointsOf(id), 0)
  };
}

function coordinationAction(world, membership, plan) {
  if (!plan) return null;
  const names = [...plan.allies, ...plan.supporters].map((entry) => entry.name).join(', ');
  return {
    action: 'secession_coordination', confederationId: Number(membership.confederationId), confederationName: membership.name,
    ...plan, reason: `Uskladjivanje koraka ka nezavisnosti: lobiranje kod ${names}`
  };
}

/**
 * Za AI republiku koja proglasava po pragu ili zeli van: { chance, coordination }.
 * chance: procjena sanse (null ako republika ne proglasava); coordination: akcija lobiranja ili null.
 */
async function planSecessionTiming(world, membership, declaring) {
  if (!membership) return { chance: null, coordination: null };
  const coordinator = isSecessionCoordinator(membership);
  if (!declaring && !coordinator) return { chance: null, coordination: null };
  const coalition = await loadSecessionCoalition(world, membership);
  const foreignSupport = coalition.foreign.filter((entry) => entry.relation >= SECESSION_COALITION.foreignSupportRelation).length;
  const chance = declaring ? assessSecessionChance({ ...coalition, foreignSupport }) : null;
  const coordination = coordinator && !(chance?.ready) ? coordinationAction(world, membership, planSecessionCoordination(coalition)) : null;
  return { chance, coordination, coalition };
}


// Jednom po potezu za par; dogovor (hronika) samo jednom za par republika.
async function executeSecessionCoordination(simulationId, world, action, turnNumber) {
  const rules = SECESSION_COALITION;
  const self = Number(world.stateId);
  for (const ally of action.allies) {
    // Republika koju vodi igrac ne dobija dogovor, lobiranje ni promjenu stava bez pristanka: samo ponudu (Issue #371).
    if (ally.player && ally.newPact) {
      await offerSecessionPactToPlayer(simulationId, { ...action, republicId: self, republicName: world.stateName }, ally, turnNumber);
      continue;
    }
    const lobbied = await applyDiplomacyEvent(simulationId, {
      stateAId: self, stateBId: ally.stateId, kind: 'secession_coordination', relationDelta: rules.partnerLobbyRelation,
      note: 'Uskladjivanje koraka ka nezavisnosti', refKey: `secession_coordination:${self}:${ally.stateId}:${turnNumber}`, turn: turnNumber
    });
    if (lobbied && ally.desireDelta) await applyMemberStanceDelta(simulationId, ally.stateId, { independenceDesire: ally.desireDelta });
    if (ally.newPact) {
      await applyDiplomacyEvent(simulationId, {
        stateAId: self, stateBId: ally.stateId, kind: 'secession_pact', relationDelta: rules.pactRelation,
        note: pactNote(action.confederationName),
        refKey: pactKey(action.confederationId, self, ally.stateId), turn: turnNumber
      });
    }
  }
  for (const supporter of action.supporters) {
    await applyDiplomacyEvent(simulationId, {
      stateAId: self, stateBId: supporter.stateId, kind: 'secession_foreign_lobby', relationDelta: rules.foreignLobbyRelation,
      note: 'Lobiranje za podrsku nezavisnosti', refKey: `secession_foreign_lobby:${self}:${supporter.stateId}:${turnNumber}`, turn: turnNumber
    });
  }
}

export { executeSecessionCoordination, loadSecessionCoalition, planSecessionTiming };
