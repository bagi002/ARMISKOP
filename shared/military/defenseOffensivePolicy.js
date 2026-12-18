// Ofanzive koje ministar odbrane zadaje vojsci (REQ-SW-901, Issue #396): vojska ne napada sve neprijatelje
// odjednom (JNA je napadala 7 drzava, pa su se jedinice rasipale po svim frontovima). Najvise
// MAX_OFFENSIVES_PER_ARMY napada; ostali neprijatelji dobijaju odbranu granice.
const MAX_OFFENSIVES_PER_ARMY = 2;
const DEFAULT_BORDER_RADIUS_KM = 80;

function borderGoal(enemyId) {
  return { kind: 'defend_border', params: { targetStateId: enemyId, cityId: null, radiusKm: DEFAULT_BORDER_RADIUS_KM } };
}

function byRatioDesc(left, right) {
  if (left === right) return 0;
  return left > right ? -1 : 1;
}

// war: ciljevi po neprijatelju (redom po udaljenosti). isOngoing: napad vec traje (prednost, bez preskakanja
// fronta svaki potez); ratioOf: odnos snaga prema meti (jaci odnos prvi).
function capOffensives(war, { isOngoing, ratioOf }, max = MAX_OFFENSIVES_PER_ARMY) {
  const attacks = war.map((goal, index) => ({ goal, index })).filter(({ goal }) => goal.kind === 'attack_state');
  if (attacks.length <= max) return war;
  const ranked = [...attacks].sort((left, right) => Number(isOngoing(right.goal)) - Number(isOngoing(left.goal))
    || byRatioDesc(ratioOf(left.goal), ratioOf(right.goal))
    || left.index - right.index);
  const keep = new Set(ranked.slice(0, max).map(({ goal }) => goal));
  return war.map((goal) => (goal.kind !== 'attack_state' || keep.has(goal) ? goal : borderGoal(goal.params.targetStateId)));
}

// Neprijatelj zajedno sa konfederacijom (i njenim clanicama) koja je takodje neprijatelj: clanicu KF brani
// vojska KF, pa odnos snaga prema Srbiji racuna i JNA (inace Hrvatska "kontranapada" Srbiju jer SUP nema poena).
function enemyBlocIds(world, enemyId) {
  const id = Number(enemyId);
  const confederationOf = world.confederationOf;
  if (!confederationOf) return [id];
  const confederationId = confederationOf.get(id) ?? id;
  if (confederationId !== id && !world.enemies?.has(confederationId)) return [id];
  const members = [...confederationOf].filter(([, owner]) => owner === confederationId).map(([memberId]) => Number(memberId));
  return [...new Set([id, confederationId, ...members])].filter((stateId) => stateId === id || world.enemies?.has(stateId));
}

export { DEFAULT_BORDER_RADIUS_KM, MAX_OFFENSIVES_PER_ARMY, borderGoal, capOffensives, enemyBlocIds };
