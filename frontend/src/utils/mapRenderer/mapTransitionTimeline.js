// Tok prelaza mape sa starog na novo stanje (REQ-SW-1378), bez crtanja: faze u milisekundama i putevi jedinica.
const INTRO_MS = 300;
const MOVE_MS = 900;
const TERRITORY_MS = 500;
const GLOW_MS = 700;
const BATTLE_MS = 900;
const HOLD_MS = 1300;
const PULSE_MS = 2000;
// Iznad ovog broja vidljivih pomjeranja pojedinacni putevi se ne mogu pratiti, pa se odmah prikaze kraj.
const MAX_MOVING_UNITS = 200;
const MOVE_EPSILON = 0.05;

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const easeInOut = (value) => (value < 0.5 ? 4 * value ** 3 : 1 - ((-2 * value + 2) ** 3) / 2);

// Prvo se vide putevi, zatim ko je sta zauzeo, pa nove bitke. Faza bez sadrzaja ne produzava prikaz.
function buildTimeline({ hasMoves = false, hasTerritory = false, hasNewBattles = false } = {}) {
  let cursor = INTRO_MS;
  const phase = (isPresent, duration) => {
    const start = cursor;
    if (isPresent) cursor += duration;
    return { start, duration: isPresent ? duration : 0 };
  };
  const move = phase(hasMoves, MOVE_MS);
  const territory = phase(hasTerritory, TERRITORY_MS);
  const glow = { start: cursor, duration: hasTerritory ? GLOW_MS : 0 };
  const battle = { start: cursor, duration: hasNewBattles ? BATTLE_MS : 0 };
  const settled = Math.max(glow.start + glow.duration, battle.start + battle.duration);
  return { move, territory, glow, battle, settled, end: settled + HOLD_MS };
}

// Napredak faze 0-1; faza bez trajanja je zavrsena cim joj dodje red.
function phaseProgress({ start, duration }, time) {
  if (duration === 0) return time >= start ? 1 : 0;
  return clamp01((time - start) / duration);
}

// Oznaka krece sa mjesta na kojem je ista formacija bila; ako je ranije stajala u drugoj grupi, sa mjesta te grupe.
// Jedinica koju igrac ranije nije vidio nema pocetak, pa se samo pojavi: put kroz maglu rata se ne otkriva.
function buildUnitMotions(fromEntries, toEntries) {
  const byNode = new Map(fromEntries.map((entry) => [String(entry.nodeId), entry]));
  const byMember = new Map(fromEntries.flatMap((entry) => entry.memberIds.map((id) => [String(id), entry])));
  const visibleAfter = new Set(toEntries.flatMap((entry) => entry.memberIds.map(String)));
  const motions = toEntries.map((entry) => {
    const member = entry.memberIds.find((id) => byMember.has(String(id)));
    const origin = member === undefined ? null : byNode.get(String(entry.nodeId)) ?? byMember.get(String(member));
    return {
      entry, origin,
      isMoving: Boolean(origin) && Math.hypot(origin.x - entry.x, origin.y - entry.y) > MOVE_EPSILON
    };
  });
  const gone = fromEntries.filter((entry) => !entry.memberIds.some((id) => visibleAfter.has(String(id))));
  return { motions, gone };
}

function resolveMotionPoint({ entry, origin, isMoving }, progress) {
  if (!isMoving) return entry;
  const eased = easeInOut(progress);
  return { ...entry, x: origin.x + (entry.x - origin.x) * eased, y: origin.y + (entry.y - origin.y) * eased };
}

// Miran puls bitke: 0-1-0 u toku dvije sekunde.
function pulseLevel(time) {
  return Math.sin((Math.PI * time) / PULSE_MS) ** 2;
}

export { MAX_MOVING_UNITS, MOVE_MS, PULSE_MS, buildTimeline, buildUnitMotions, phaseProgress, pulseLevel, resolveMotionPoint };
