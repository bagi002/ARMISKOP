import { appendCareerEntry } from './engineerPolicy.js';

// Povratak inzenjera kada drzava napusti konfederaciju (REQ-SW-819).
// U konfederaciji je trziste rada zajednicko, pa inzenjeri rade i u drugim clanicama. Poslije izlaska:
// inzenjeri preostalih clanica (i same konfederacije) koji rade u drzavi koja izlazi vracaju se kuci,
// a inzenjeri drzave koja izlazi vracaju se iz preostalih clanica u nju. Ostaju bez posla do sledeceg trzista.
function planConfederationExitRepatriation(engineers, { leavingStateId, remainingStateIds, turnNumber, names = {} }) {
  const leaving = Number(leavingStateId);
  const remaining = new Set([...remainingStateIds].map(Number));
  remaining.delete(leaving);
  return engineers.flatMap((engineer) => {
    const home = Number(engineer.homeStateId);
    const work = Number(engineer.workStateId);
    const outgoing = work === leaving && remaining.has(home);
    const returning = home === leaving && remaining.has(work);
    if (!outgoing && !returning) return [];
    const from = names[work] ?? `država #${work}`;
    const to = names[home] ?? `država #${home}`;
    const text = outgoing
      ? `Napustio ${from} poslije izlaska iz konfederacije; vratio se u ${to}`
      : `Vratio se iz ${from} u ${to} poslije izlaska iz konfederacije`;
    return [{
      engineerId: engineer.id,
      fromStateId: work,
      toStateId: home,
      direction: outgoing ? 'outgoing' : 'returning',
      engineer: {
        ...engineer,
        workStateId: home,
        factoryId: null,
        joinedFactoryTurn: null,
        arrivedStateTurn: turnNumber,
        unemployedSince: turnNumber,
        career: appendCareerEntry(engineer.career, { turn: turnNumber, type: 'repatriated', text })
      }
    }];
  });
}

function summarizeRepatriation(moves) {
  return {
    outgoing: moves.filter((move) => move.direction === 'outgoing').length,
    returning: moves.filter((move) => move.direction === 'returning').length
  };
}

export { planConfederationExitRepatriation, summarizeRepatriation };
