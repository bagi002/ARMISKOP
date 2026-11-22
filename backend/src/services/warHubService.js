import { currentRound } from '../../../shared/peace/negotiationPolicy.js';
import { listLatestBattleRounds } from '../repositories/battleRoundSummaryRepository.js';
import { listOpenNegotiations } from '../repositories/peace/peaceNegotiationRepository.js';

// Ratni hub (REQ-SW-610): lista ratova zna otvorene pregovore o miru i ko na njih ceka odgovor;
// detalj rata zna posljednju rundu svake bitke.

function waitingPlayerIds(negotiation) {
  const round = currentRound(negotiation);
  if (!round || round.status !== 'pending') return [];
  return round.requiredPlayerIds.filter((id) => !round.approvedPlayerIds.includes(id));
}

async function decorateWarList(simulationId, snapshot) {
  const byWar = new Map();
  (await listOpenNegotiations(simulationId)).forEach((negotiation) => {
    const entry = byWar.get(negotiation.warId) ?? { count: 0, waiting: new Set() };
    entry.count += 1;
    waitingPlayerIds(negotiation).forEach((id) => entry.waiting.add(id));
    byWar.set(negotiation.warId, entry);
  });
  const wars = snapshot.wars.map((war) => ({
    ...war,
    openNegotiationCount: byWar.get(war.id)?.count ?? 0,
    peaceAwaitingPlayerIds: [...(byWar.get(war.id)?.waiting ?? [])]
  }));
  const peaceWars = wars.filter((war) => war.status === 'active' && war.openNegotiationCount > 0).length;
  return { ...snapshot, wars, metrics: { ...snapshot.metrics, peaceWars } };
}

async function decorateWarDetail(detail) {
  const battles = [...detail.activeBattles, ...detail.completedBattles];
  const rounds = await listLatestBattleRounds(battles.map((battle) => battle.id));
  const withRound = (battle) => ({ ...battle, lastRound: rounds.get(battle.id) ?? null });
  return { ...detail, activeBattles: detail.activeBattles.map(withRound), completedBattles: detail.completedBattles.map(withRound) };
}

export { decorateWarDetail, decorateWarList };
