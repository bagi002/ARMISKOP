// Strateski profil drzave (REQ-SW-411): tezine zelja kasa u budzetu vlade; Spoljne obaveze uvijek 1.
const STRATEGY_PROFILES = Object.freeze([
  { key: 'balanced', label: 'Uravnotežen', weights: { military: 1, education: 1, industry: 1, infrastructure: 1 } },
  { key: 'militaristic', label: 'Militaristički', weights: { military: 2, education: 0.6, industry: 0.9, infrastructure: 0.6 } },
  { key: 'economic', label: 'Ekonomski', weights: { military: 0.7, education: 0.8, industry: 1.8, infrastructure: 1 } },
  { key: 'developmental', label: 'Razvojni', weights: { military: 0.6, education: 1.6, industry: 1, infrastructure: 1.5 } }
]);

const DEFAULT_STRATEGY_PROFILE = 'balanced';
const PROFILE_BY_KEY = new Map(STRATEGY_PROFILES.map((profile) => [profile.key, profile]));

function isStrategyProfile(key) {
  return PROFILE_BY_KEY.has(key);
}

function normalizeStrategyProfile(key) {
  return isStrategyProfile(key) ? key : DEFAULT_STRATEGY_PROFILE;
}

function resolveProfileLabel(key) {
  return PROFILE_BY_KEY.get(normalizeStrategyProfile(key)).label;
}

function resolveProfileWeight(profileKey, budgetKey) {
  return PROFILE_BY_KEY.get(normalizeStrategyProfile(profileKey)).weights[budgetKey] ?? 1;
}

// Profil samo pomjera vrijednost ponude (REQ-SW-1526): korijen težine, pa dobra ponuda prolazi kod svakog profila.
function resolveProfileShift(profileKey, budgetKey) {
  return Math.sqrt(resolveProfileWeight(profileKey, budgetKey));
}

// input = { profile, gmProfile, threatened, occupiedCities, reclaimCities?, calmSince, turnNumber, worstNeighborRelation }.
// Vraca { profile, reason } kada profil treba promijeniti, inace { profile: null, reason }.
function planStrategyProfile(input, params) {
  const current = normalizeStrategyProfile(input.profile);
  const gm = normalizeStrategyProfile(input.gmProfile);
  // reclaimCities (REQ-SW-926): gradovi koje drzi protivnik i poslije mira drze Militaristicki profil.
  if (input.threatened || input.occupiedCities > 0 || input.reclaimCities > 0) {
    const cause = input.threatened ? 'država je u ratu'
      : input.occupiedCities > 0 ? `okupirano gradova: ${input.occupiedCities}` : `gradova za oslobođenje: ${input.reclaimCities}`;
    if (current === 'militaristic') return { profile: null, reason: `Profil ostaje Militaristički (${cause}).` };
    return { profile: 'militaristic', reason: `Prelazak na Militaristički profil: ${cause}.` };
  }
  if (current === gm) return { profile: null, reason: `Profil ${resolveProfileLabel(current)} je profil koji je izabrao GM.` };
  const calmTurns = input.calmSince === null ? Infinity : input.turnNumber - input.calmSince;
  if (calmTurns < params.calmTurns) {
    return { profile: null, reason: `Mir traje ${calmTurns} poteza; povratak na ${resolveProfileLabel(gm)} poslije ${params.calmTurns}.` };
  }
  if (input.worstNeighborRelation !== null && input.worstNeighborRelation < params.relationFloor) {
    return { profile: null, reason: `Susjed ima odnos ${input.worstNeighborRelation} (ispod ${params.relationFloor}); profil ostaje.` };
  }
  return { profile: gm, reason: `Dug mir i bez neprijateljskih susjeda: povratak na ${resolveProfileLabel(gm)}.` };
}

export {
  DEFAULT_STRATEGY_PROFILE,
  STRATEGY_PROFILES,
  isStrategyProfile,
  normalizeStrategyProfile,
  planStrategyProfile,
  resolveProfileLabel,
  resolveProfileShift,
  resolveProfileWeight
};
