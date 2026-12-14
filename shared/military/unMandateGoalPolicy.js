import {
  DEFAULT_UN_WAR_MANDATE_MISSION_MODE,
  normalizeWarMandateMissionMode
} from '../un/warMandateMissionPolicy.js';

// Ciljevi UN vojske iskljucivo iz vazecih mandata rezolucija (REQ-SW-552, REQ-SW-556).
// mandates: [{ warId, side: 'A'|'B', missionMode?, resolutionNumber?, title? }]
// wars: [{ warId, name?, sides: { A: number[], B: number[] } }]
// Vraca { goals, enemyIds, allyIds, notes }.

const DEFAULT_MAX_TERRITORY_PERCENT = 100;
const DEFAULT_RESERVE_SHARE = 10;

function oppositeSide(side) {
  return side === 'A' ? 'B' : 'A';
}

function pushFullSupportGoals(goals, foes, mandate, side) {
  foes.forEach((targetStateId) => {
    goals.push({
      kind: 'attack_state',
      params: { targetStateId, maxTerritoryPercent: DEFAULT_MAX_TERRITORY_PERCENT },
      reason: `UN mandat${mandate.resolutionNumber ? ` #${mandate.resolutionNumber}` : ''}: strana ${side} vs drzava ${targetStateId}`
    });
  });
}

function pushRestoreGoals(goals, friends, mandate) {
  if (!friends.length) return;
  goals.push({
    kind: 'liberate',
    params: { officialStateIds: friends },
    reason: `UN mandat${mandate.resolutionNumber ? ` #${mandate.resolutionNumber}` : ''}: samo povrat teritorije`
  });
}

// Tampon zona: UN stoji na teritoriji branjene strane uz granicu protivnika (REQ-SW-783).
function pushDefendOnlyGoals(goals, friends, foes, mandate) {
  foes.forEach((targetStateId) => {
    goals.push({
      kind: 'defend_border',
      params: { targetStateId, radiusKm: 80, protectedStateIds: friends },
      reason: `UN mandat${mandate.resolutionNumber ? ` #${mandate.resolutionNumber}` : ''}: odbrana prema ${targetStateId}`
    });
  });
}

function planUnMandateGoals(mandates, wars, { reserveSharePercent = DEFAULT_RESERVE_SHARE } = {}) {
  const warById = new Map((wars ?? []).map((war) => [Number(war.warId), war]));
  const enemyIds = new Set();
  const allyIds = new Set();
  const goals = [];
  const notes = [];

  (mandates ?? []).forEach((mandate) => {
    const war = warById.get(Number(mandate.warId));
    if (!war) {
      notes.push(`Mandat rata #${mandate.warId}: rat nije aktivan.`);
      return;
    }
    const side = mandate.side === 'B' ? 'B' : 'A';
    const missionMode = normalizeWarMandateMissionMode(mandate.missionMode ?? DEFAULT_UN_WAR_MANDATE_MISSION_MODE);
    const friends = (war.sides?.[side] ?? []).map(Number).filter((id) => id > 0);
    const foes = (war.sides?.[oppositeSide(side)] ?? []).map(Number).filter((id) => id > 0);
    friends.forEach((id) => allyIds.add(id));
    foes.forEach((id) => enemyIds.add(id));

    if (!foes.length && missionMode !== 'restore_territory') {
      notes.push(`Mandat #${mandate.resolutionNumber ?? mandate.warId}: nema protivnika na strani ${oppositeSide(side)}.`);
      return;
    }

    if (missionMode === 'restore_territory') {
      if (!friends.length) {
        notes.push(`Mandat #${mandate.resolutionNumber ?? mandate.warId}: nema saveznika za povrat teritorije.`);
        return;
      }
      pushRestoreGoals(goals, friends, mandate);
      notes.push(`Mandat #${mandate.resolutionNumber ?? mandate.warId}: misija samo povrat teritorije.`);
      return;
    }

    if (missionMode === 'defend_only') {
      if (!foes.length) return;
      pushDefendOnlyGoals(goals, friends, foes, mandate);
      notes.push(`Mandat #${mandate.resolutionNumber ?? mandate.warId}: misija samo odbrana (tampon zona, bez napada).`);
      return;
    }

    if (!foes.length) return;
    pushFullSupportGoals(goals, foes, mandate, side);
  });

  goals.push({
    kind: 'defend_state',
    params: { reserveSharePercent: Number(reserveSharePercent) || DEFAULT_RESERVE_SHARE },
    reason: 'UN: odbrana kontingenta'
  });

  if (!enemyIds.size) {
    notes.push('Nema vazaceg mandata: UN vojska ne napada (samo mirnodopski raspored).');
  }

  return {
    goals: goals.map(({ kind, params }) => ({ kind, params })),
    enemyIds: [...enemyIds].sort((left, right) => left - right),
    allyIds: [...allyIds].sort((left, right) => left - right),
    notes
  };
}

export { DEFAULT_MAX_TERRITORY_PERCENT, DEFAULT_RESERVE_SHARE, planUnMandateGoals };
