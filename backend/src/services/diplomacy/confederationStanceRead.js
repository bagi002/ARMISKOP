import {
  assessBargaining, assessMemberClimate, assessMemberLeverage, normalizeMemberStance, resolveArmyCap,
  resolveMemberLeaveFloor, resolveMemberSeats, secessionIntent
} from '../../../../shared/confederation/index.js';
import { RELATION_DELTAS } from '../../../../shared/diplomacy/relationPolicy.js';
import { all } from '../../config/database.js';
import { countStateSoldiers } from '../../repositories/confederation/confederationRulesRepository.js';
import { countStateWeapons } from '../../repositories/confederation/memberWeaponLimitRepository.js';
import { listMemberStanceRows } from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { loadMemberStrengthBreakdowns } from '../../repositories/confederation/memberStrengthRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { loadMemberVetoStatuses } from '../confederation/confederationVetoService.js';

// Prikaz stava clanica na kartici Odnosi (REQ-SW-673): bias, zelja, snaga, rezim KF.
// Raspored scenarija je interna mehanika AI i ne salje se u UI (REQ-SW-675).

// Spremnost KF na sljedeci zahtjev clanice (REQ-SW-745), istom formulom kao odluka KF.
function assessViewBargaining({ stance, strength, relation, leverage, climate, rights, armyCap }) {
  const floor = resolveMemberLeaveFloor({ stance, strength });
  const leaveFloor = floor === null ? null : floor + leverage.leaveFloorBoost;
  return assessBargaining({
    relation,
    stance,
    strength,
    climate,
    secessionRisk: leaveFloor !== null && relation + RELATION_DELTAS.rightsDemandRejected < leaveFloor,
    secessionIntent: secessionIntent(stance),
    currentContribution: rights?.contributionPercent ?? null,
    currentRules: rights ?? null,
    armyCap
  });
}

function buildStanceView(row, { strength, strengthFactors, relation, climate, armyCap, veto }) {
  const stance = normalizeMemberStance(row).stance;
  const leverage = assessMemberLeverage({ stance, strength });
  const bargaining = assessViewBargaining({ stance, strength, relation, leverage, climate, rights: row.rights, armyCap });
  return {
    stateId: row.memberId,
    name: row.memberName,
    powerBias: stance.powerBias,
    independenceDesire: stance.independenceDesire,
    powerFocus: stance.powerFocus,
    independence: stance.independence,
    strength: leverage.strength,
    strengthFactors: strengthFactors ?? [],
    // Poslanici u glasanjima KF po snazi (REQ-SW-897) i pravo veta (jednom u dvije godine).
    seats: resolveMemberSeats(leverage.strength),
    veto: veto ?? null,
    separatism: leverage.separatism,
    leverageMode: leverage.mode,
    bargainingPower: bargaining.power,
    concessionWillingness: bargaining.willingness,
    concessionTier: bargaining.tier,
    warThresholdShift: leverage.warThresholdShift,
    yearlyRelationDrift: leverage.yearlyRelationDrift,
    relationToConfederation: relation,
    hasPlayer: row.memberHasPlayer,
    stanceLocked: row.stanceLocked,
    rights: row.rights ?? null
  };
}

async function loadContext(simulationId) {
  const [timeline] = await all('SELECT current_year FROM simulations WHERE id = ?;', [simulationId]);
  const rows = await listMemberStanceRows(simulationId);
  const relations = await listRelationRows(simulationId);
  const relationOf = (left, right) => {
    const row = relations.find((entry) => (entry.stateAId === left && entry.stateBId === right)
      || (entry.stateAId === right && entry.stateBId === left));
    return row ? Number(row.value) : 0;
  };
  return { year: Number(timeline?.current_year), rows, relationOf };
}

async function viewsForConfederation(simulationId, confederationId, context) {
  const strengths = await loadMemberStrengthBreakdowns(simulationId, confederationId);
  const rows = context.rows.filter((row) => row.confederationId === Number(confederationId));
  const climate = assessMemberClimate(rows);
  const armyCap = resolveArmyCap(await countStateSoldiers(simulationId, Number(confederationId)));
  const vetoes = await loadMemberVetoStatuses(simulationId, rows.map((row) => row.memberId));
  return rows
    .map((row) => buildStanceView(row, {
      veto: vetoes.get(row.memberId),
      climate,
      armyCap,
      strength: strengths.get(row.memberId)?.strength,
      strengthFactors: strengths.get(row.memberId)?.factors,
      relation: Math.round(context.relationOf(row.memberId, row.confederationId))
    }))
    .sort((left, right) => right.separatism - left.separatism);
}

// Sve clanice KF sa stavom i snagom (prikaz na kartici Konfederacija same KF ili clanice).
async function loadConfederationMembersStance(simulationId, confederationId) {
  const context = await loadContext(simulationId);
  const members = await viewsForConfederation(simulationId, confederationId, context);
  if (!members.length) return null;
  // Trenutno tesko naoruzanje uz limite KF (REQ-SW-757).
  for (const member of members) member.weaponCounts = await countStateWeapons(simulationId, member.stateId);
  return { confederationId: Number(confederationId), year: context.year, members };
}

export { loadConfederationMembersStance };
