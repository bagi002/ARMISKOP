import { SECESSION_OPPORTUNITY } from '../confederation/secessionOpportunityPolicy.js';

// Revansizam poslije mira u ratu nastalom ustankom (REQ-SW-804, REQ-SW-805, Issue #181).
// Brojke cekaju potvrdu vlasnika.
const REVANCHE = Object.freeze({
  // Napetost koju pogodna prilika dodaje prema drzavi sa kojom je drzava zavrsila rat iz ustanka.
  opportunityTension: 20,
  // Meta nije prilika ako je bar ovoliko puta jaca od nas (isti prag kao pogodan trenutak za otcjepljenje, REQ-SW-787).
  weakForceRatio: SECESSION_OPPORTUNITY.weakForceRatio,
  // Dio kase Infrastruktura koji ustanicka drzava sa teritorijom ulaze u rast svoje nacije u gradovima mete (REQ-SW-805).
  kinGrowthBudgetShare: 0.2,
  casusBelli: 'revansizam poslije ustanka'
});

/**
 * Pogodan trenutak za novi rat protiv drzave iz zavrsenog ustanka.
 * targetWars: [{ name }] aktivni ratovi mete u kojima mi ne ucestvujemo; superiority: nasa nadmoc (REQ-SW-418);
 * pact: aktivan pakt o nenapadanju (mirovni ili ugovor). Vraca razlog ili null.
 */
function findRevancheOpportunity({ targetWars = [], superiority = 0, pact = false }) {
  if (pact) return null;
  if (targetWars.length) return `meta je u ratu (${targetWars[0].name})`;
  const ratio = Number(superiority) > 0 ? 1 / Number(superiority) : Infinity;
  if (ratio < REVANCHE.weakForceRatio) return `meta nije bar ${REVANCHE.weakForceRatio}x jaca (${ratio.toFixed(1)}x)`;
  return null;
}

export { REVANCHE, findRevancheOpportunity };
