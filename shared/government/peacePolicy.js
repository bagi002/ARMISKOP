// Mir iz vlade (REQ-SW-420, REQ-SW-421): kada je rat izgubljen i kada se ponuda prekida vatre prihvata.
// history: teritorija drzave po potezima, od najstarijeg ka najnovijem ([{ turnNumber, territory }]).
function countLosingStreak(history) {
  let streak = 0;
  for (let index = history.length - 1; index > 0; index -= 1) {
    if (history[index].territory < history[index - 1].territory) streak += 1;
    else break;
  }
  return streak;
}

function territoryAt(history, turnNumber) {
  const before = history.filter((entry) => entry.turnNumber <= turnNumber);
  return (before[before.length - 1] ?? history[0])?.territory ?? null;
}

// input = { history, warStartTurn, militaryBalance }; vraca { lost, reasons, streak, lostPercent }.
function assessWar(input, params) {
  const streak = countLosingStreak(input.history);
  const start = territoryAt(input.history, input.warStartTurn);
  const now = input.history[input.history.length - 1]?.territory ?? null;
  const lostPercent = start > 0 && now !== null ? Math.max(0, ((start - now) / start) * 100) : 0;
  const reasons = [];
  if (streak >= params.losingTurns) reasons.push(`gubi teritoriju ${streak} poteza zaredom`);
  if (lostPercent > params.lostTerritoryPercent) reasons.push(`izgubljeno ${Math.round(lostPercent)}% teritorije od pocetka rata`);
  if (input.militaryBalance < 0) reasons.push('kasa Vojska je u minusu');
  return { lost: reasons.length > 0, reasons, streak, lostPercent: Math.round(lostPercent * 10) / 10 };
}

// Drzava dobija teritoriju kada je sada ima vise nego prije zadatog broja poteza.
function isGainingTerritory(history, turns) {
  if (history.length < 2) return false;
  const now = history[history.length - 1];
  const past = history[Math.max(0, history.length - 1 - turns)];
  return now.territory > past.territory;
}

// Bez ministra spoljnih poslova: prihvata kada ne dobija teritoriju ili i sama gubi rat.
function decideCeasefireOffer({ history, assessment }, params) {
  if (assessment.lost) return { accept: true, reason: `i sami gubimo rat (${assessment.reasons.join('; ')})` };
  if (!isGainingTerritory(history, params.losingTurns)) return { accept: true, reason: `ne dobijamo teritoriju zadnjih ${params.losingTurns} poteza` };
  return { accept: false, reason: `dobijamo teritoriju zadnjih ${params.losingTurns} poteza` };
}

// Mjeseci prekida vatre: potez traje 3 mjeseca.
function ceasefireMonths(turns) {
  return Math.max(3, Math.min(120, Math.round(turns) * 3));
}

export { assessWar, ceasefireMonths, countLosingStreak, decideCeasefireOffer, isGainingTerritory };
