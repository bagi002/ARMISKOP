import { RIGHTS_ANSWER_KIND, describeRightsAnswer } from '../../../shared/confederation/index.js';
import { OFFER_ANSWER_KIND, describeOfferAnswer } from '../../../shared/diplomacy/index.js';
import { MINISTER_RETIRED_KIND, describeMinisterRetirement } from '../../../shared/government/ministerRetirementPolicy.js';

const READ_ONLY_KINDS = new Set([RIGHTS_ANSWER_KIND, OFFER_ANSWER_KIND, MINISTER_RETIRED_KIND]);

function isReadOnlyDecision(kind) {
  return READ_ONLY_KINDS.has(kind);
}

const KIND_CONSEQUENCE = Object.freeze({
  exile_unit_formation: 'Odobrenje formira jedinicu u vojsci vlade u egzilu (naoružanje iz njene Rezerve).',
  exile_uprising_approval: 'Odobrenje pokreće ustanak vlade u egzilu i otvara rat protiv države jurisdikcije.',
  independence_response: 'Rat ili mir odlučuje glasanje članica (prosta većina, kod izjednačenja jače članice); tvoj izbor važi samo bez datih glasova. Mirno rjesenje traži prolaz jedinica i procenat raspada.',
  independence_vote: 'Odlučuje prosta većina datih glasova članica; kod izjednačenja prevladava strana jačih članica (vojna snaga). Glas bez odgovora do sljedećeg poteza se ne računa.',
  confederation_join: 'Prijem traži 2/3 glasova članica; država druge nacije u miru ulazi samo kad su sve članice sa njom u dobrim odnosima.',
  confederation_join_vote: 'Za prijem trebaju 2/3 svih članica. Glas bez odgovora do sljedećeg poteza računa se kao da nema podrške.',
  confederation_admission_offer: 'Prihvatanjem tražiš pristup konfederaciji sa teritorijom koju držiš; o prijemu glasa polovina članica bez napadnute. Odbijanje vodi do pritiska, a odbijen ultimatum daje konfederaciji povod za rat.',
  secession_pact_offer: 'Prihvatanjem sklapaš dogovor o zajedničkom izlasku iz konfederacije: prva republika koja proglasi nezavisnost računa na podršku druge. Dogovor bez tvog prihvatanja ne nastaje; odbijanje nema posljedica, a ista republika ne nudi ponovo narednih 12 poteza.',
  confederation_rights_demand: 'Prihvatanjem republika dobija tražena prava; kontrom mijenjaš doprinos koji plaća.',
  confederation_budget_request: 'Preporuka KF za budžet republike (samo obavještenje): KF javlja koliko smanjuje svoja ulaganja i koliko budžeta preporučuje po kasama. Ne prihvata se niti odbija i nema posljedica na odnos; potvrda samo zatvara stari zahtjev.',
  confederation_rights_propose: 'Pošalji premijeru KF traženi doprinos i prava; odbijanjem preskačeš ovaj godišnji ciklus. Odgovor stiže kao depeša: AI premijer odgovara u sljedećem potezu, igrač ili GM do isteka roka. Stanje pratiš na kartici Odnosi.'
});
const DEFAULT_CONSEQUENCE = 'Prihvaćena se izvršava pri obračunu poteza; odbijena ili istekla se ne izvršava.';
function describeDecisionConsequence(decision) {
  if (decision.kind === MINISTER_RETIRED_KIND) return describeMinisterRetirement(decision.payload);
  if (decision.kind === RIGHTS_ANSWER_KIND) return describeRightsAnswer(decision.payload);
  if (decision.kind === OFFER_ANSWER_KIND) return describeOfferAnswer(decision.payload);
  return KIND_CONSEQUENCE[decision.kind] ?? DEFAULT_CONSEQUENCE;
}

export { describeDecisionConsequence, isReadOnlyDecision };
