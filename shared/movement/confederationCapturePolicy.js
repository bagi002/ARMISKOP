import { resolveEnemyStates } from './territoryAccess.js';

// Federalni plijen (REQ-SW-527): osvajanje u ratu konfederacije ide na samu konfederaciju
// (ne na clanicu-nosioca ni na clanicu sa najduzom granicom dzepa), dok se ne preda republici.

function resolveConfederationOf(stateId, confederationOf) {
  const id = Number(stateId);
  if (!confederationOf) return null;
  if (confederationOf instanceof Map) return confederationOf.get(id) ?? null;
  const value = confederationOf[String(id)] ?? confederationOf[id];
  return value === undefined || value === null ? null : Number(value);
}

// Ako bi plijen pao clanici, a konfederacija je u ratu sa gubitnikom, holder postaje konfederacija.
function resolveFederalCaptureTarget(toStateId, fromStateId, { confederationOf, relations } = {}) {
  const to = Number(toStateId);
  const from = Number(fromStateId);
  if (!Number.isFinite(to) || !Number.isFinite(from) || to === from) return to;
  const confederationId = resolveConfederationOf(to, confederationOf);
  if (confederationId === null || confederationId === to) return to;
  const enemies = resolveEnemyStates(relations, confederationId);
  if (!enemies.has(from)) return to;
  return confederationId;
}

function federalizeCaptureChanges(changes, context) {
  if (!changes?.length) return changes ?? [];
  return changes.map((change) => {
    const to = resolveFederalCaptureTarget(change.to, change.from, context);
    return to === Number(change.to) ? change : { ...change, to };
  });
}

export { federalizeCaptureChanges, resolveConfederationOf, resolveFederalCaptureTarget };
