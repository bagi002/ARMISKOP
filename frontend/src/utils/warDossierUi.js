import { countLabel } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { formatPoints, formatTerritory, formatWarDate } from './simulationWarsUi.js';

// Pregled rata u Komandnom stolu (REQ-SW-1451): jedna tabela gubitaka obje strane i tok rata po bitkama.
const SIDES = Object.freeze(['A', 'B']);
const RECENT_BATTLES = 8;
const WON = Object.freeze({ attacker_won: 'attackerSide', attacker_gain: 'attackerSide', defender_won: 'defenderSide', defender_gain: 'defenderSide' });

function compareLosses(label, key, left, right) {
  const total = left.points + right.points;
  const better = Math.round(left.points) === Math.round(right.points) ? null : left.points < right.points ? 'A' : 'B';
  return { key, label, A: left, B: right, better, shareA: total > 0 ? (left.points / total) * 100 : null };
}

function buildLossRows(sides) {
  const [left, right] = SIDES.map((key) => sides[key].losses);
  return [
    compareLosses('Ukupno', 'total', left, right),
    ...Object.values(left.byCategory).map((entry) => compareLosses(entry.label, entry.category, entry, right.byCategory[entry.category]))
  ];
}

function describeCourseTerritory(battle, sideNames) {
  if (battle.isContact || !battle.territoryTransfer) return null;
  const side = battle.territoryTransfer > 0 ? battle.attackerSide : battle.defenderSide;
  return `${sideNames[side]} ${formatTerritory(Math.abs(battle.territoryTransfer))}`;
}

// Bitke redom kojim su počele. Pobjednik je strana u ratu, a ne država koja je napala.
function buildWarCourse({ battles, war }) {
  const sideNames = { A: war.sideAName, B: war.sideBName };
  const ordered = [...battles].sort((left, right) => left.createdTurnNumber - right.createdTurnNumber || left.id - right.id);
  const steps = ordered.map((battle, index) => {
    const isActive = battle.status === 'active';
    const winner = isActive ? null : battle[WON[battle.outcome]] ?? null;
    return {
      id: battle.id, number: index + 1, name: battle.name, isActive, winner,
      result: isActive ? 'U toku' : winner ? `Pobjeda: ${sideNames[winner]}` : battle.outcome === 'draw' ? 'Bez pobjednika' : 'Ishod nije zabilježen',
      reason: battle.completionReasonLabel, territory: describeCourseTerritory(battle, sideNames),
      date: isActive ? `od ${formatWarDate(battle.createdYear, battle.createdMonth)}` : formatWarDate(battle.endYear, battle.endMonth)
    };
  });
  const wins = (side) => steps.filter((step) => step.winner === side).length;
  const draws = steps.filter((step) => !step.isActive && !step.winner).length;
  return {
    steps: steps.slice(-RECENT_BATTLES),
    earlier: Math.max(0, steps.length - RECENT_BATTLES),
    score: [
      ...SIDES.map((side) => `${sideNames[side]} ${countLabel(wins(side), ['pobjeda', 'pobjede', 'pobjeda'])}`),
      draws ? `bez pobjednika ${draws}` : null
    ].filter(Boolean).join(' · '),
    held: war.heldTerritory ? SIDES.map((side) => ({ side, name: sideNames[side], text: formatTerritory(war.heldTerritory[side]).replace('+', '') })) : null
  };
}

function describeParticipant(participant) {
  return {
    type: participant.participantType === 'confederation' ? 'Konfederacija' : 'Država',
    armies: participant.armyCount ? `vojski: ${participant.armyCount}` : null,
    dates: participant.status === 'exited'
      ? `${formatWarDate(participant.joinedYear, participant.joinedMonth)} – ${formatWarDate(participant.exitedYear, participant.exitedMonth)}`
      : `od ${formatWarDate(participant.joinedYear, participant.joinedMonth)}`,
    status: participant.status === 'exited' ? `Izašla${participant.exitReasonLabel ? ` (${participant.exitReasonLabel})` : ''}` : 'Aktivan učesnik',
    losses: `${participant.losses.quantity} kom. / ${formatPoints(participant.losses.points)} poena`
  };
}

export { buildLossRows, buildWarCourse, describeParticipant };
