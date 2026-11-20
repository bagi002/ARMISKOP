// Predlozi UN rezolucija AI ministra spoljnih poslova (REQ-SW-565).
// Ciste funkcije: ukidanje, mandat (ispravna strana + tip misije), sankcije, embargo, mirovna misija.
const HARMFUL_MEASURES = new Set(['war_neutrality', 'arms_trade_embargo', 'financial_sanctions']);

function nameOf(names, id) {
  return names?.get?.(id) ?? `Drzava ${id}`;
}

function involvesUs(war, world) {
  const ids = [...(war.sides?.A ?? []), ...(war.sides?.B ?? [])];
  return ids.some((id) => world.ownStates.has(id) || world.allies.has(id));
}

// Strana na kojoj smo mi ili saveznik; null ako nismo u ratu.
function ourWarSide(war, world) {
  if ((war.sides?.A ?? []).some((id) => world.ownStates.has(id) || world.allies.has(id))) return 'A';
  if ((war.sides?.B ?? []).some((id) => world.ownStates.has(id) || world.allies.has(id))) return 'B';
  return null;
}

function opposingSide(side) {
  return side === 'A' ? 'B' : 'A';
}

function hitsUs(world, resolution, wars) {
  if ((resolution.targetStateIds ?? []).some((id) => world.ownStates.has(Number(id)))) return true;
  const measureHit = (resolution.measures ?? []).some((measure) => HARMFUL_MEASURES.has(measure.measureType)
    && measure.isInForce !== false
    && (measure.states ?? []).some((entry) => world.ownStates.has(entry.stateId)));
  if (measureHit) return true;
  const ruleHit = (resolution.rules ?? []).some((rule) => rule.targetScope === 'state'
    && world.ownStates.has(Number(rule.targetStateId)));
  if (ruleHit) return true;
  const mandate = resolution.warMandate;
  if (!mandate) return false;
  const war = wars.find((entry) => entry.warId === Number(mandate.warId));
  if (!war) return false;
  const opposed = war.sides[opposingSide(mandate.side)] ?? [];
  return opposed.some((id) => world.ownStates.has(id));
}

function planRepeal(world, snapshot, wars) {
  const repealing = new Set(snapshot.resolutions.filter((resolution) => resolution.status === 'pending')
    .flatMap((resolution) => (resolution.supersedes ?? []).map((entry) => Number(entry.resolutionId))));
  const target = snapshot.resolutions.find((resolution) => resolution.status === 'adopted' && !resolution.isRevoked
    && resolution.resolutionKind !== 'repeal' && !repealing.has(resolution.id) && hitsUs(world, resolution, wars));
  if (!target) return null;
  return {
    type: 'repeal',
    resolutionId: target.id,
    title: target.title,
    reason: `Predlog ukidanja rezolucije ${target.resolutionNumber} "${target.title}" (pogadja nas)`
  };
}

// Jacina nase strane vs protivnicke (poeni vojske); null bez podataka.
function sideForceRatio(war, side, points) {
  if (!points?.size) return null;
  const ours = (war.sides[side] ?? []).reduce((sum, id) => sum + (points.get(id) ?? 0), 0);
  const theirs = (war.sides[opposingSide(side)] ?? []).reduce((sum, id) => sum + (points.get(id) ?? 0), 0);
  if (theirs <= 0) return ours > 0 ? 2 : 1;
  return ours / theirs;
}

function pickMissionMode(ratio) {
  if (ratio === null) return 'full_support';
  if (ratio < 0.7) return 'defend_only';
  if (ratio < 1.1) return 'restore_territory';
  return 'full_support';
}

function planWarMandate(world, snapshot, wars, points) {
  const covered = new Set(snapshot.resolutions.filter((resolution) => resolution.warMandate
    && (resolution.status === 'pending' || (resolution.status === 'adopted' && !resolution.isRevoked)))
    .map((resolution) => Number(resolution.warMandate.warId)));
  const war = wars.find((entry) => !covered.has(entry.warId) && ourWarSide(entry, world));
  if (!war) return null;
  const side = ourWarSide(war, world);
  const enemySide = opposingSide(side);
  const aggressor = (war.sides[enemySide] ?? []).map((id) => nameOf(world.stateNames, id)).join(', ');
  const missionMode = pickMissionMode(sideForceRatio(war, side, points));
  return {
    type: 'mandate',
    warId: war.warId,
    warName: war.name,
    side,
    missionMode,
    aggressor,
    reason: `Predlog mandata UN vojske (${missionMode}) u ratu "${war.name}" protiv (${aggressor})`
  };
}

function strongestEnemy(world, points) {
  if (!world.enemies?.size) return null;
  return [...world.enemies].sort((left, right) => (points.get(right) ?? 0) - (points.get(left) ?? 0) || left - right)[0];
}

function hasActiveMeasure(snapshot, measureType, stateId) {
  return snapshot.resolutions.some((resolution) => {
    if (resolution.status !== 'pending' && !(resolution.status === 'adopted' && !resolution.isRevoked)) return false;
    return (resolution.measures ?? []).some((measure) => measure.measureType === measureType
      && (measure.states ?? []).some((entry) => Number(entry.stateId) === stateId));
  });
}

function planSanctions(world, snapshot, points) {
  const target = strongestEnemy(world, points);
  if (target == null) return null;
  if (hasActiveMeasure(snapshot, 'financial_sanctions', target)) return null;
  const name = nameOf(world.stateNames, target);
  return {
    type: 'sanctions',
    targetId: target,
    targetName: name,
    reason: `Predlog rezolucije: finansijske sankcije drzavi ${name} (ratuje protiv nas)`
  };
}

function planEmbargo(world, snapshot, points) {
  const target = strongestEnemy(world, points);
  if (target == null) return null;
  if (hasActiveMeasure(snapshot, 'arms_trade_embargo', target)) return null;
  const name = nameOf(world.stateNames, target);
  return {
    type: 'embargo',
    targetId: target,
    targetName: name,
    reason: `Predlog rezolucije: embargo na oruzje drzavi ${name} (ratuje protiv nas)`
  };
}

function hasActivePeacekeeping(snapshot) {
  return snapshot.resolutions.some((resolution) => resolution.peacekeepingMission
    && (resolution.status === 'pending' || (resolution.status === 'adopted' && !resolution.isRevoked)));
}

// Mirovna misija kada traje rat u kojem ucestvujemo/saveznik, a nema aktivnog PK ovlascenja.
function planPeacekeeping(world, snapshot, wars, params) {
  if (hasActivePeacekeeping(snapshot)) return null;
  const war = wars.find((entry) => involvesUs(entry, world));
  if (!war) return null;
  const durationTurns = Math.max(1, Math.min(60, Number(params.peacekeepingDurationTurns) || 12));
  return {
    type: 'peacekeeping',
    warId: war.warId,
    warName: war.name,
    durationTurns,
    reason: `Predlog mirovne misije UN (${durationTurns} poteza) zbog rata "${war.name}"`
  };
}

function wantsProposal(params, flag, atWar) {
  if (params[flag]) return true;
  // U ratu AI sam predlaze kljucne rezolucije i kad su zastavice iskljucene (GM moze autoProposeInConflict=false).
  if (params.autoProposeInConflict === false) return false;
  return Boolean(atWar);
}

function pickUnProposal(world, params, snapshot, wars, points = new Map()) {
  const atWar = wars.some((war) => involvesUs(war, world) || world.enemies?.size > 0);
  if (snapshot.resolutions.some((resolution) => resolution.status === 'pending' && resolution.proposerStateId === world.stateId)) {
    return null;
  }
  if (wantsProposal(params, 'proposeRepeal', atWar)) {
    const repeal = planRepeal(world, snapshot, wars);
    if (repeal) return repeal;
  }
  if (wantsProposal(params, 'proposeWarMandate', atWar)) {
    const mandate = planWarMandate(world, snapshot, wars, points);
    if (mandate) return mandate;
  }
  if (wantsProposal(params, 'proposeSanctions', atWar)) {
    const sanctions = planSanctions(world, snapshot, points);
    if (sanctions) return sanctions;
  }
  if (wantsProposal(params, 'proposeSanctions', atWar) || wantsProposal(params, 'proposeEmbargo', atWar)) {
    const embargo = planEmbargo(world, snapshot, points);
    if (embargo) return embargo;
  }
  if (wantsProposal(params, 'proposePeacekeeping', atWar)) {
    const peacekeeping = planPeacekeeping(world, snapshot, wars, params);
    if (peacekeeping) return peacekeeping;
  }
  return null;
}

function buildUnResolutionPayload(world, action) {
  if (action.type === 'repeal') {
    return {
      title: `Ukidanje: ${action.title}`.slice(0, 120),
      description: `${world.stateName} trazi ukidanje rezolucije koja je pogadja.`,
      proposerStateId: world.stateId,
      resolutionKind: 'repeal',
      supersedesResolutionIds: [action.resolutionId]
    };
  }
  if (action.type === 'mandate') {
    return {
      title: `Mandat UN vojske: ${action.warName}`.slice(0, 120),
      description: `${world.stateName} trazi da UN vojska (${action.missionMode}) stane protiv (${action.aggressor}).`,
      proposerStateId: world.stateId,
      resolutionKind: 'new',
      warMandate: { warId: action.warId, side: action.side, missionMode: action.missionMode }
    };
  }
  if (action.type === 'peacekeeping') {
    return {
      title: `Mirovna misija: ${action.warName}`.slice(0, 120),
      description: `${world.stateName} predlaze mirovnu misiju UN zbog rata "${action.warName}".`,
      proposerStateId: world.stateId,
      resolutionKind: 'new',
      peacekeepingMission: { durationTurns: action.durationTurns }
    };
  }
  if (action.type === 'embargo') {
    return {
      title: `Embargo na oruzje: ${action.targetName}`.slice(0, 120),
      description: `${world.stateName} trazi embargo na trgovinu oruzjem drzavi ${action.targetName}.`,
      proposerStateId: world.stateId,
      resolutionKind: 'new',
      measures: [{ measureType: 'arms_trade_embargo', stateIds: [action.targetId] }]
    };
  }
  return {
    title: `Finansijske sankcije: ${action.targetName}`.slice(0, 120),
    description: `${world.stateName} trazi finansijske sankcije drzavi ${action.targetName} koja ratuje protiv nje.`,
    proposerStateId: world.stateId,
    resolutionKind: 'new',
    measures: [{ measureType: 'financial_sanctions', stateIds: [action.targetId] }]
  };
}

export {
  buildUnResolutionPayload,
  hitsUs,
  ourWarSide,
  pickMissionMode,
  pickUnProposal,
  planEmbargo,
  planPeacekeeping,
  planRepeal,
  planSanctions,
  planWarMandate,
  wantsProposal
};
