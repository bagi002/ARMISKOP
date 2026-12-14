import { createRandom } from '../map/prng.js';
import { REVANCHE } from './revanchePolicy.js';

// Ratna napetost i predlog objave rata (REQ-SW-418, REQ-SW-419).
const MAX_CASUS_BELLI = 2;
// Slabija drzava gubi do 30 napetosti; puna kazna vec pri pola snage mete sa saveznicima (REQ-SW-418).
const WEAKNESS_PENALTY = 30;

function round(value) {
  return Math.round(value * 10) / 10;
}

function superiorityLabel(input) {
  const allies = Number(input.targetAllies) || 0;
  return `nadmoc ${round(input.superiority)}x${allies ? ` (sa ${allies} saveznika mete)` : ''}`;
}

// input = { relation, casusBelli: [razlozi], superiority, targetAllies?, militaristic, pact,
// unRestricted, poorFunds, activeWars?, diplomaticPenalty?, opportunity? (revansizam, REQ-SW-804) }.
// superiority je manji od odnosa snaga na granici i odnosa poena prema meti sa saveznicima.
// Vraca { value (0..100), parts: [{ label, value }] }.
const SECOND_WAR_PENALTY = 30;

function computeWarTension(input) {
  const casus = Math.min(MAX_CASUS_BELLI, input.casusBelli.length);
  const weakness = Math.min(1, 2 * Math.max(0, 1 - input.superiority));
  const activeWars = Math.max(0, Number(input.activeWars) || 0);
  const parts = [
    { label: `odnos ${input.relation}`, value: 0.35 * Math.max(0, -input.relation) },
    { label: casus ? `povod: ${input.casusBelli.join(', ')}` : 'bez povoda', value: 15 * casus },
    { label: superiorityLabel(input), value: 20 * Math.min(1, Math.max(0, input.superiority - 1)) },
    { label: `slabija vojska (${round(input.superiority)}x)`, value: -WEAKNESS_PENALTY * weakness },
    { label: 'Militaristicki profil', value: input.militaristic ? 10 : 0 },
    { label: `pogodna prilika: ${input.opportunity}`, value: input.opportunity ? REVANCHE.opportunityTension : 0 },
    { label: 'diplomatska procjena', value: -Math.max(0, Number(input.diplomaticPenalty) || 0) },
    { label: 'pakt o nenapadanju', value: input.pact ? -25 : 0 },
    { label: 'UN mjera protiv drzave', value: input.unRestricted ? -20 : 0 },
    { label: 'kasa Vojska < 4 poteza obaveza', value: input.poorFunds ? -15 : 0 },
    // Vec u ratu: -30 po aktivnom ratu (max 2) — smanjuje sansu za drugi front (REQ-SW-548).
    {
      label: activeWars ? `vec u ratu (${activeWars})` : 'nije u ratu',
      value: activeWars ? -SECOND_WAR_PENALTY * Math.min(2, activeWars) : 0
    }
  ].filter((part) => part.value !== 0 || part.label.startsWith('odnos'));
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return { value: round(Math.min(100, Math.max(0, total))), parts: parts.map((part) => ({ ...part, value: round(part.value) })) };
}

// p = ((T - prag) / (100 - prag))^2 x najveca sansa (sa pragom 40: ((T - 40) / 60)^2); ispod praga 0.
function resolveWarChance(tension, params) {
  if (tension <= params.minTension) return 0;
  const span = 100 - params.minTension;
  const ratio = span > 0 ? Math.min(1, (tension - params.minTension) / span) : 1;
  return ratio * ratio * (params.chancePercent / 100);
}

// Ponovljiv "rat je neophodan" po simulaciji, potezu i paru drzava.
function rollWarDecision(simulationId, turnNumber, stateId, targetId) {
  return createRandom(`war-decision:${simulationId}:${turnNumber}:${stateId}:${targetId}`)();
}

function pickWarTarget(entries) {
  return entries.reduce((best, entry) => (!best || entry.tension.value > best.tension.value ? entry : best), null);
}

export { computeWarTension, pickWarTarget, resolveWarChance, rollWarDecision };
