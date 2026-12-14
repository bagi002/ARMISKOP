import { GOVERNMENT_POSTS, MINISTRY_KEYS, PREMIER_POST, resolvePostLabel } from '../../../shared/government/index.js';

// Imenovanja i razresenja u vladama izmedju dva snimka (REQ-SW-316). Novi premijer daje vest o mandataru sa
// celim sastavom vlade. Samo potvrđena rekonstrukcija je vijest o promjenama ministara.
const FORMED_IMPORTANCE = 62;
const PREMIER_LEFT_IMPORTANCE = 45;
const RESHUFFLE_IMPORTANCE = 48;

function event(turnNumber, type, stateId, importance, payload) {
  return { key: `${type}:${stateId}:${turnNumber}`, type, category: 'politics', importance, payload };
}

function member(post, holder) {
  return { post, label: resolvePostLabel(post), name: holder.name, level: holder.level, perk: holder.perk, perkLevel: holder.perkLevel };
}

function cabinet(government, appointedPosts) {
  return MINISTRY_KEYS.map((post) => (government[post]
    ? { ...member(post, government[post]), isNew: appointedPosts.has(post) }
    : { post, label: resolvePostLabel(post), name: null, isNew: false }));
}

function diffPosts(before, after) {
  const appointed = [];
  const dismissed = [];
  GOVERNMENT_POSTS.forEach((post) => {
    const previous = before[post];
    const current = after[post];
    if (current && previous?.id !== current.id) appointed.push({ ...member(post, current), previousName: previous?.name ?? null });
    if (previous && !current) dismissed.push(member(post, previous));
  });
  return { appointed, dismissed };
}

function detectStateGovernment(stateId, before, after, state, turnNumber, reshuffled) {
  const { appointed, dismissed } = diffPosts(before, after);
  if (!appointed.length && !dismissed.length) return [];
  const premier = appointed.find((entry) => entry.post === PREMIER_POST);
  if (premier) {
    const appointedPosts = new Set(appointed.map((entry) => entry.post));
    return [event(turnNumber, 'government_formed', stateId, FORMED_IMPORTANCE, {
      state, premier, cabinet: cabinet(after, appointedPosts), dismissed: dismissed.filter((entry) => entry.post !== PREMIER_POST)
    })];
  }
  const premierLeft = dismissed.find((entry) => entry.post === PREMIER_POST);
  const appointedPosts = new Set(appointed.map(({ post }) => post));
  return [
    ...(premierLeft ? [event(turnNumber, 'premier_dismissed', stateId, PREMIER_LEFT_IMPORTANCE, { state, premier: premierLeft })] : []),
    ...(reshuffled ? [event(turnNumber, 'government_reshuffled', stateId, RESHUFFLE_IMPORTANCE, {
      state,
      premier: after[PREMIER_POST] ? member(PREMIER_POST, after[PREMIER_POST]) : null,
      cabinet: cabinet(after, appointedPosts)
    })] : [])
  ];
}

// Prvi snimak sa vladama samo belezi stanje, da postojece vlade ne izadju kao nova imenovanja.
function detectGovernmentChanges(prev, next, turnNumber) {
  const before = prev?.politics?.governments;
  const after = next?.politics?.governments;
  if (!before || !after) return [];
  const stateIds = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...stateIds]
    .filter((id) => next.stateNames?.[id] ?? next.states?.[id])
    .flatMap((id) => {
      const state = { id: Number(id), name: next.stateNames?.[id] ?? next.states?.[id]?.name ?? '' };
      const reshuffleTurn = next.politics.cabinetReshuffleTurns?.[id];
      const reshuffled = reshuffleTurn != null && reshuffleTurn !== prev.politics.cabinetReshuffleTurns?.[id];
      return detectStateGovernment(id, before[id] ?? {}, after[id] ?? {}, state, turnNumber, reshuffled);
    });
}

export { detectGovernmentChanges };
