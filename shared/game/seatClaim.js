// Zauzimanje sjedista na LAN-u (REQ-SW-583): bez naloga; klijent ima nasumican clientId, a provjera stanja
// (svake 4 s) je heartbeat. Sjediste je zauzeto dok ga drugi klijent nije napustio duze od SEAT_TIMEOUT_MS.
const SEAT_TIMEOUT_MS = 30000;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

function isValidClientId(value) {
  return typeof value === 'string' && CLIENT_ID_PATTERN.test(value);
}

// claim: { claimedClientId, lastSeenAt (ms) }; vraca { state: 'free' | 'mine' | 'busy', secondsAgo }.
function resolveSeatClaim(claim, clientId, now = Date.now()) {
  const claimedBy = claim?.claimedClientId ?? null;
  const lastSeen = Number(claim?.lastSeenAt) || 0;
  const secondsAgo = lastSeen ? Math.max(0, Math.round((now - lastSeen) / 1000)) : null;
  if (!claimedBy) return { state: 'free', secondsAgo: null };
  if (claimedBy === clientId) return { state: 'mine', secondsAgo };
  if (!lastSeen || now - lastSeen >= SEAT_TIMEOUT_MS) return { state: 'free', secondsAgo };
  return { state: 'busy', secondsAgo };
}

function describeSeatClaim(claim) {
  if (claim?.state === 'mine') return 'Ti';
  if (claim?.state === 'busy') return `Zauzeto (aktivan prije ${claim.secondsAgo ?? 0} s)`;
  return 'Slobodno';
}

export { SEAT_TIMEOUT_MS, describeSeatClaim, isValidClientId, resolveSeatClaim };
