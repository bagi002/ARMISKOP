// Serije: ista vest za istu drzavu ili kompaniju vise poteza zaredom dobija dodatnu vaznost (REQ-SW-280).
const STREAK_MIN = 3;
const STREAK_BONUS = 10;
const STREAK_LOOKBACK = 6;
const EXCLUDED_TYPES = new Set(['battle_report', 'war_report', 'war_anniversary', 'bloodiest_battle']);

function streakId(type, payload) {
  const subject = payload?.state?.id ?? payload?.company?.id;
  if (subject === undefined || subject === null || EXCLUDED_TYPES.has(type)) return null;
  return [type, payload.metric, subject].filter((part) => part !== undefined && part !== null).join(':');
}

function countStreak(id, turnNumber, idsByTurn) {
  let streak = 1;
  for (let turn = turnNumber - 1; idsByTurn.get(turn)?.has(id); turn -= 1) streak += 1;
  return streak;
}

// history: [{ turnNumber, type, payload }] iz ranijih izdanja.
function applyEventStreaks(events, history, turnNumber) {
  const idsByTurn = new Map();
  history.forEach((row) => {
    const id = streakId(row.type, row.payload);
    if (!id) return;
    if (!idsByTurn.has(row.turnNumber)) idsByTurn.set(row.turnNumber, new Set());
    idsByTurn.get(row.turnNumber).add(id);
  });
  return events.map((event) => {
    const id = event.key.endsWith(`:${turnNumber}`) ? streakId(event.type, event.payload) : null;
    const streak = id ? countStreak(id, turnNumber, idsByTurn) : 1;
    if (streak < STREAK_MIN) return event;
    return { ...event, importance: event.importance + STREAK_BONUS, payload: { ...event.payload, streak } };
  });
}

export { STREAK_LOOKBACK, applyEventStreaks };
