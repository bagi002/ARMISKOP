import { INFRASTRUCTURE_DECAY_RATE } from '../economy/infrastructurePolicy.js';

// Infrastruktura nema najviši nivo (REQ-SW-759, odluka vlasnika uz #1159): koliko se ulaže odlučuje isplativost ponude
// ministra (REQ-SW-1523), jer svaki sljedeći poen košta više, a rođeni se dijele sa ostalim državama.
// Poeni da grad poslije pada ovog poteza ostane na svom nivou.
// decayFactor: urbanistički zavod usporava pad grada (REQ-SW-1721).
function resolveKeepPoints(level, decayFactor = 1) {
  return Math.max(0, level / (1 - INFRASTRUCTURE_DECAY_RATE * decayFactor) - level);
}

export { resolveKeepPoints };
