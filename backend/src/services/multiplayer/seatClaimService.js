import { isValidClientId, resolveSeatClaim } from '../../../../shared/game/seatClaim.js';
import { clearOtherSeatClaims, clearSeatClaim, listSeatClaims, saveSeatClaim, touchSeatClaim } from '../../repositories/seatClaimRepository.js';
import { listSimulationPlayers } from '../../repositories/simulationPlayerRepository.js';

// Zauzimanje sjedista na LAN-u (REQ-SW-583): bez naloga; X-Client-Id identifikuje pregledac.
function requireClient(clientId) {
  if (!isValidClientId(clientId)) throw Object.assign(new Error('Nedostaje oznaka klijenta (X-Client-Id).'), { statusCode: 400 });
}

async function listSeats(simulationId, clientId, now = Date.now()) {
  const [players, claims] = await Promise.all([listSimulationPlayers(simulationId), listSeatClaims(simulationId)]);
  const byPlayer = new Map(claims.map((claim) => [claim.playerId, claim]));
  return players.map((player) => ({ ...player, claim: resolveSeatClaim(byPlayer.get(player.id), clientId, now) }));
}

// Zauzmi sjediste; aktivno tudje sjediste trazi force ("Ipak udji"), inace 409 sa podacima o zauzetosti.
async function claimSeat(simulationId, playerId, clientId, { force = false } = {}, now = Date.now()) {
  requireClient(clientId);
  const seat = (await listSeats(simulationId, clientId, now)).find((entry) => entry.id === Number(playerId));
  if (!seat) throw Object.assign(new Error('Igrac nije pronadjen.'), { statusCode: 404 });
  if (seat.claim.state === 'busy' && !force) {
    throw Object.assign(new Error(`Sjediste "${seat.name}" je zauzeto (aktivan prije ${seat.claim.secondsAgo} s).`), {
      statusCode: 409, code: 'seat_busy', details: seat.claim
    });
  }
  await saveSeatClaim(simulationId, seat.id, clientId, now);
  await clearOtherSeatClaims(simulationId, clientId, seat.id);
  return listSeats(simulationId, clientId, now);
}

async function releaseSeat(simulationId, playerId, clientId) {
  requireClient(clientId);
  await clearSeatClaim(simulationId, Number(playerId), clientId);
  return listSeats(simulationId, clientId);
}

// Heartbeat uz provjeru stanja: osvjezava sopstveno zauzimanje, a slobodno sjediste (isteklo ili izabrano prije
// zauzimanja) ponovo zauzima; vraca stanje mog sjedista ('busy' = drugi klijent je preuzeo sjediste).
async function heartbeatSeat(simulationId, playerId, clientId, now = Date.now()) {
  if (!playerId || !isValidClientId(clientId)) return null;
  const seat = (await listSeats(simulationId, clientId, now)).find((entry) => entry.id === Number(playerId));
  if (!seat) return null;
  if (seat.claim.state === 'mine') await touchSeatClaim(simulationId, seat.id, clientId, now);
  if (seat.claim.state === 'free') await saveSeatClaim(simulationId, seat.id, clientId, now);
  return seat.claim.state === 'busy' ? seat.claim : { state: 'mine', secondsAgo: 0 };
}

export { claimSeat, heartbeatSeat, listSeats, releaseSeat };
