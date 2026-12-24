import { FRIENDLY_SPLIT_RELATION } from './independenceWarPolicy.js';
import { SEPARATIST_DESIRE_MIN } from './memberStancePolicy.js';
import { LOBBY_SUPPORT_RELATION } from './secessionWarEndPolicy.js';

// Uskladjeno otcjepljenje republika (Issue #338, REQ-SW-860..864): AI republika ne proglasava nezavisnost sama i
// slaba, vec procjenjuje sansu sa drugim republikama koje teze izlasku i sa stranom podrskom, lobira i ceka talas.
const SECESSION_COALITION = Object.freeze({
  // Clanica sa ovolikom zeljom je moguci saveznik (isti prag kao talas iz REQ-SW-839).
  partnerDesireMin: 55,
  // Saveznik sa zeljom od 70% ili sa dogovorom donosi punu snagu, ostali pola.
  fullPartnerDesireMin: SEPARATIST_DESIRE_MIN,
  openPartnerWeight: 0.5,
  // KF koja ratuje na vise frontova slabije brani cjelovitost: +5 p.p. sanse po savezniku (najvise 3).
  partnerBonus: 5,
  partnerBonusMax: 3,
  // Strana drzava sa odnosom bar 25 je podrska: +5 p.p. po drzavi (najvise 3).
  foreignSupportRelation: LOBBY_SUPPORT_RELATION,
  foreignBonus: 5,
  foreignBonusMax: 3,
  // Ispod ove sanse republika odlaze redovno proglasenje (prag odnosa, ujedinjenje sa maticom).
  chanceMin: 40,
  chanceMax: 95,
  // Lobiranje svakog poteza dok republika ceka.
  partnerLobbyRelation: 2,
  partnerLobbyDesire: 1,
  partnerLobbyDesireCap: SEPARATIST_DESIRE_MIN,
  pactRelation: 5,
  foreignLobbyRelation: 3,
  foreignLobbyTargets: 3,
  // Talas bloka: saveznik koji je proglasio nezavisnost je prilika 6 poteza (ili dok ratuje), vec od 50% zelje.
  waveTurns: 6,
  waveDesireMin: 50,
  relationBelow: FRIENDLY_SPLIT_RELATION,
  // Dogovor sa republikom koju vodi igrac nastaje samo kao ponuda koju igrac prihvati (Issue #371):
  // poslije odbijanja ili isteka ista republika ne nudi ponovo narednih 12 poteza.
  offerKind: 'secession_pact_offer',
  offerCooldownTurns: 12
});

const positive = (value) => Math.max(0, Number(value) || 0);

function partnerWeight(partner) {
  return partner.pact || Number(partner.independenceDesire) >= SECESSION_COALITION.fullPartnerDesireMin
    ? 1
    : SECESSION_COALITION.openPartnerWeight;
}

function shareOf(own, federal) {
  return own + federal > 0 ? (100 * own) / (own + federal) : 50;
}

/**
 * republicPoints, federalPoints (KF + lojalne clanice bez saveznika), partners [{ name, points, independenceDesire, pact }],
 * foreignSupport: broj stranih drzava sa odnosom bar 25. Vraca { chance, alone, ready, reason }.
 */
function assessSecessionChance({ republicPoints = 0, federalPoints = 0, partners: candidates = [], foreignSupport = 0 }) {
  const rules = SECESSION_COALITION;
  // Republika koju vodi igrac je saveznik tek kad je dogovor prihvatila (Issue #371).
  const partners = candidates.filter((partner) => !partner.player || partner.pact);
  const own = positive(republicPoints);
  const federal = positive(federalPoints);
  const allied = partners.reduce((sum, partner) => sum + positive(partner.points) * partnerWeight(partner), 0);
  const bonus = rules.partnerBonus * Math.min(partners.length, rules.partnerBonusMax)
    + rules.foreignBonus * Math.min(positive(foreignSupport), rules.foreignBonusMax);
  const chance = Math.min(rules.chanceMax, Math.round(shareOf(own + allied, federal) + bonus));
  const alone = Math.round(shareOf(own, federal));
  const names = partners.map((partner) => partner.name).join(', ');
  const reason = `šansa ${chance}% (sama ${alone}%${names ? `, saveznici: ${names}` : ', bez saveznika'}, strana podrška ${positive(foreignSupport)})`;
  return { chance, alone, ready: chance >= rules.chanceMin, reason };
}

// Republika vodi lobiranje kada jako zeli izlazak, a odnos sa KF nije prijateljski.
function isSecessionCoordinator({ independenceDesire, relation }) {
  return Number(independenceDesire) >= SEPARATIST_DESIRE_MIN && Number(relation) < SECESSION_COALITION.relationBelow;
}

/**
 * Plan lobiranja: partners [{ stateId, name, independenceDesire, pact }], foreign [{ stateId, name, relation }].
 * Saveznik ispod 70% zelje dobija +1; strane drzave sa najboljim nenegativnim odnosom (najvise 3) dobijaju +3 odnosa.
 */
function planSecessionCoordination({ partners = [], foreign = [] }) {
  const rules = SECESSION_COALITION;
  const allies = partners.map((partner) => ({
    stateId: Number(partner.stateId),
    name: partner.name,
    newPact: !partner.pact,
    // Igracu se stav ne mijenja bez njegovog pristanka: dogovor mu stize kao ponuda (Issue #371).
    player: partner.player === true,
    desireDelta: !partner.player && Number(partner.independenceDesire) < rules.partnerLobbyDesireCap ? rules.partnerLobbyDesire : 0
  }));
  const supporters = foreign.filter((entry) => Number(entry.relation) >= 0)
    .sort((left, right) => right.relation - left.relation || left.stateId - right.stateId)
    .slice(0, rules.foreignLobbyTargets)
    .map((entry) => ({ stateId: Number(entry.stateId), name: entry.name }));
  return allies.length || supporters.length ? { allies, supporters } : null;
}

/**
 * Talas bloka: secessions [{ name, stateId, declaredTurn, atWar, bloc }]. Vraca saveznika iz bloka koji je
 * proglasio nezavisnost u posljednjih 6 poteza ili jos ratuje (novije od prisilnog povratka), ili null.
 */
function findBlocWave({ secessions = [], turnNumber, returnedTurn = null }) {
  return secessions.find((entry) => entry.bloc
    && (returnedTurn === null || entry.declaredTurn > returnedTurn)
    && (entry.atWar || Number(turnNumber) - entry.declaredTurn <= SECESSION_COALITION.waveTurns)) ?? null;
}

export {
  SECESSION_COALITION, assessSecessionChance, findBlocWave, isSecessionCoordinator, partnerWeight, planSecessionCoordination
};
