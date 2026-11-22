import { resolveSeatClaim } from '../../../../shared/game/seatClaim.js';
import { summarizeLobby } from '../../../../shared/game/lobbyStatus.js';
import { listSeatClaims } from '../../repositories/seatClaimRepository.js';
import { listSimulationPlayers } from '../../repositories/simulationPlayerRepository.js';
import { heartbeatSeat } from './seatClaimService.js';

// Cekaonica (REQ-SW-617): provjera je i heartbeat mog sjedista; sjediste je prisutno dok ga drzi aktivan racunar.
async function getLobby(simulationId, playerId, clientId, now = Date.now()) {
  if (playerId) await heartbeatSeat(simulationId, playerId, clientId, now);
  const [players, claims] = await Promise.all([listSimulationPlayers(simulationId), listSeatClaims(simulationId)]);
  const byPlayer = new Map(claims.map((claim) => [claim.playerId, claim]));
  return summarizeLobby(players.map((player) => {
    const raw = byPlayer.get(player.id);
    const claim = resolveSeatClaim(raw, clientId, now);
    const present = claim.state !== 'free';
    return { id: player.id, name: player.name, color: player.color ?? null, present, isMe: claim.state === 'mine', clientKey: present ? raw.claimedClientId : null };
  }));
}

export { getLobby };
