import { appendCareerEntry } from './engineerPolicy.js';
import { leavePlace } from './workplace/workplaceModel.js';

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
    return [{ ...returnHome(engineer, { turnNumber, names, outgoing }), direction: outgoing ? 'outgoing' : 'returning' }];
  });
}

// Poslije bilo koje promjene članstva (REQ-SW-1686): ko je radio van svoje države samo zahvaljujući zajedničkom
// tržištu, a to tržište više ne dijeli s njom, vraća se kući. Ko se ranije odselio u drugu državu ostaje tamo.
function planMembershipRepatriation(engineers, { previousScopeOf, scopeOf, turnNumber, names = {} }) {
  return engineers.flatMap((engineer) => {
    const home = Number(engineer.homeStateId);
    const work = Number(engineer.workStateId);
    if (home === work || previousScopeOf(home) !== previousScopeOf(work) || scopeOf(home) === scopeOf(work)) return [];
    return [returnHome(engineer, { turnNumber, names, outgoing: previousScopeOf(work) !== scopeOf(work) })];
  });
}

// Povratak kući i odlazak sa mjesta, kakvo god bilo (fabrika, centar ili kompanija).
function returnHome(engineer, { turnNumber, names, outgoing }) {
  const home = Number(engineer.homeStateId);
  const work = Number(engineer.workStateId);
  const from = names[work] ?? `država #${work}`;
  const to = names[home] ?? `država #${home}`;
  const text = outgoing
    ? `Napustio ${from} poslije izlaska iz konfederacije; vratio se u ${to}`
    : `Vratio se iz ${from} u ${to} poslije izlaska iz konfederacije`;
  const moved = {
    ...engineer,
    workStateId: home,
    joinedFactoryTurn: null,
    jobNote: { code: 'repatriated', turn: turnNumber },
    arrivedStateTurn: turnNumber,
    unemployedSince: turnNumber,
    career: appendCareerEntry(engineer.career, { turn: turnNumber, type: 'repatriated', text })
  };
  leavePlace(moved);
  return { engineerId: engineer.id, fromStateId: work, toStateId: home, engineer: moved };
}

function summarizeRepatriation(moves) {
  return {
    outgoing: moves.filter((move) => move.direction === 'outgoing').length,
    returning: moves.filter((move) => move.direction === 'returning').length
  };
}

export { planConfederationExitRepatriation, planMembershipRepatriation, summarizeRepatriation };
