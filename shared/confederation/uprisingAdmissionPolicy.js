// Aktivna politika prijema ustanicke drzave poslije mira (REQ-SW-806, Issue #182): ciste funkcije.
// Dok ustanici drze teritoriju clanice, AI konfederacija trazi njihov prijem: ponuda, pritisak, ultimatum.
// Brojke su prijedlog agenta; vlasnik ih jos nije potvrdio.

const ADMISSION_OFFER_KIND = 'confederation_admission_offer';
// Konfederacija salje sledecu ponudu najranije toliko poteza poslije prethodne.
const UPRISING_ADMISSION_INTERVAL_TURNS = 4;
// Pritisak: promjena odnosa konfederacije i ustanika kada salje ponudu pod pritiskom.
const UPRISING_ADMISSION_PRESSURE_RELATION = -10;
// Ustanici pod pritiskom pristaju kada im je odnos sa konfederacijom bar ovoliki.
const UPRISING_ADMISSION_PRESSURE_ACCEPT_RELATION = 0;
// Ustanici pristaju na ultimatum kada konfederacija ima bar toliko puta vise vojnih poena.
const UPRISING_ADMISSION_ULTIMATUM_STRENGTH = 2;
// Na ponudu konfederacije AI clanica glasa za kada joj je podrska (REQ-SW-775) bar ovolika.
const UPRISING_INITIATIVE_SUPPORT_MIN = -25;

const ADMISSION_STAGES = Object.freeze(['offer', 'pressure', 'ultimatum']);
const ADMISSION_STAGE_LABELS = Object.freeze({ offer: 'Ponuda prijema', pressure: 'Ponuda prijema pod pritiskom', ultimatum: 'Ultimatum za prijem' });
const REFUSED = new Set(['rejected', 'expired']);

function verdict(accept, reason) {
  return { accept, reason };
}

// offers: ranije ponude iste konfederacije istim ustanicima, rastuce po potezu ({ status }).
// Svako uzastopno odbijanje (ili istek) dize stepen: ponuda -> pritisak -> ultimatum.
function resolveAdmissionStage(offers = []) {
  let refusals = 0;
  for (let index = offers.length - 1; index >= 0 && REFUSED.has(offers[index].status); index -= 1) refusals += 1;
  return ADMISSION_STAGES[Math.min(refusals, ADMISSION_STAGES.length - 1)];
}

function isAdmissionOfferDue({ lastOfferTurn = null, turnNumber }) {
  if (lastOfferTurn === null || lastOfferTurn === undefined) return true;
  return Number(turnNumber) - Number(lastOfferTurn) >= UPRISING_ADMISSION_INTERVAL_TURNS;
}

// Ko je meta politike: ustanici nisu clanica, drze grad iz ustanka, opstali su i vise ne ratuju sa clanicom.
function admissionBlock({ isMember, heldCityCount, stillOpposed, survivalBlock, atWarWithConfederation, pendingRequest }) {
  if (isMember) return 'ustanici su već članica konfederacije';
  if (!heldCityCount) return 'ustanici ne drže nijedan grad iz ustanka';
  if (stillOpposed) return 'rat sa napadnutom članicom traje (posredovanje REQ-SW-795)';
  if (survivalBlock) return survivalBlock;
  if (atWarWithConfederation) return 'ustanici su u ratu sa konfederacijom';
  if (pendingRequest) return 'zahtjev ili ponuda prijema već čeka odgovor';
  return null;
}

// Odgovor AI ustanika. wantsToJoin: ukljucen pristup konfederaciji u foreign.confederation (postojeca logika).
function decideAdmissionOffer({ stage, wantsToJoin, relation = 0, atWarWithConfederation = false, confederationPoints = 0, rebelPoints = 0 }) {
  if (atWarWithConfederation) return verdict(false, 'u ratu smo sa konfederacijom');
  if (wantsToJoin) return verdict(true, 'ulazimo u konfederaciju sa teritorijom koju držimo');
  if (stage !== 'offer' && relation >= UPRISING_ADMISSION_PRESSURE_ACCEPT_RELATION) {
    return verdict(true, `popuštamo pod pritiskom (odnos ${Math.round(relation)})`);
  }
  if (stage === 'ultimatum' && confederationPoints >= Math.max(1, rebelPoints) * UPRISING_ADMISSION_ULTIMATUM_STRENGTH) {
    return verdict(true, `konfederacija je višestruko jača (${Math.round(confederationPoints)} prema ${Math.round(rebelPoints)} poena)`);
  }
  return verdict(false, stage === 'offer' ? 'ne tražimo pristup konfederaciji' : `ne popuštamo (odnos ${Math.round(relation)})`);
}

export {
  ADMISSION_OFFER_KIND,
  ADMISSION_STAGES,
  ADMISSION_STAGE_LABELS,
  UPRISING_ADMISSION_INTERVAL_TURNS,
  UPRISING_ADMISSION_PRESSURE_ACCEPT_RELATION,
  UPRISING_ADMISSION_PRESSURE_RELATION,
  UPRISING_ADMISSION_ULTIMATUM_STRENGTH,
  UPRISING_INITIATIVE_SUPPORT_MIN,
  admissionBlock,
  decideAdmissionOffer,
  isAdmissionOfferDue,
  resolveAdmissionStage
};
