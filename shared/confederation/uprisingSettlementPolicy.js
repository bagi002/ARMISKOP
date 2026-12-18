import { seatsOf, sumSeats } from './memberSeatsPolicy.js';

// Ustanak na teritoriji konfederacije (REQ-SW-795, REQ-SW-796, REQ-SW-797): ciste funkcije.
// Konfederacija nastoji da zadrzi teritoriju: stalno nudi posredovanje, a predug rat rjesava prijemom ustanika.
// Brojke su prijedlog agenta; vlasnik ih jos nije potvrdio (Issue #158).

// Konfederacija ponavlja ponudu posredovanja na svakih toliko poteza dok rat traje.
const UPRISING_MEDIATION_INTERVAL_TURNS = 4;
// Legitimitet ustanika: postoji bar toliko mjeseci igre, drzi grad iz ustanka i ne gubi rat.
const UPRISING_LEGITIMACY_MONTHS = 12;
// Rat je predug kada traje bar toliko mjeseci igre; tada konfederacija nudi rjesenje sa prijemom ustanika.
const UPRISING_PROLONGED_WAR_MONTHS = 36;
// Ustanici gube rat kada imaju manje teritorije nego prije toliko poteza.
const UPRISING_LOSING_WINDOW_TURNS = 4;
// AI clanica glasa za prijem ustanika kada joj je podrska veca od ovoga (opsti prag 50 ne vazi).
const UPRISING_MEMBER_SUPPORT_MIN = 0;

function verdict(accept, reason) {
  return { accept, reason };
}

// lastOfferTurn: potez posljednje ponude konfederacije u ovom ratu ili null.
function isUprisingMediationDue({ lastOfferTurn = null, turnNumber }) {
  if (lastOfferTurn === null || lastOfferTurn === undefined) return true;
  return Number(turnNumber) - Number(lastOfferTurn) >= UPRISING_MEDIATION_INTERVAL_TURNS;
}

// history: [{ turnNumber, territory }] rastuce po potezu.
function isUprisingLosing(history = []) {
  if (history.length < 2) return false;
  const now = history[history.length - 1];
  const past = history[Math.max(0, history.length - 1 - UPRISING_LOSING_WINDOW_TURNS)];
  return now.territory < past.territory;
}

function assessUprisingLegitimacy({ elapsedMonths = 0, heldCityCount = 0, losing = false }) {
  if (!heldCityCount) return { legitimate: false, reason: 'ustanici ne drze nijedan grad iz ustanka' };
  if (elapsedMonths < UPRISING_LEGITIMACY_MONTHS) {
    return { legitimate: false, reason: `ustanak traje ${elapsedMonths} od potrebnih ${UPRISING_LEGITIMACY_MONTHS} mjeseci` };
  }
  if (losing) return { legitimate: false, reason: `ustanici gube teritoriju zadnjih ${UPRISING_LOSING_WINDOW_TURNS} poteza` };
  return { legitimate: true, reason: `ustanak traje ${elapsedMonths} mjeseci i drzi ${heldCityCount} gradova` };
}

function isUprisingSettlementDue({ elapsedMonths = 0, legitimate = false }) {
  return legitimate && elapsedMonths >= UPRISING_PROLONGED_WAR_MONTHS;
}

// Odgovor AI strane na rjesenje konfederacije: ustanici ulaze u konfederaciju sa teritorijom koju drze.
// role: 'rebel' | 'target'. Napadnuta clanica pristaje dok ustanak ima legitimitet; kada ga gubi, ona pobjedjuje.
function decideUprisingSettlement({ role, legitimate, reason = '' }) {
  if (!legitimate) return verdict(false, `rjesenje ne vazi: ${reason}`);
  if (role === 'rebel') return verdict(true, 'ulazimo u konfederaciju sa teritorijom koju drzimo');
  return verdict(true, `rat traje predugo, konfederacija ga rjesava (${reason})`);
}

// Glasanje o prijemu ustanika: napadnuta clanica ne glasa (nema veto), dovoljna je polovina ostalih clanica.
// members: [{ stateId, name, support, atWar, isAttacked, playerVote }].
// minSupport: na ponudu same konfederacije (REQ-SW-806) AI clanica glasa za i uz nizu podrsku (>=).
function tallyUprisingJoinVotes(members = [], { minSupport = null } = {}) {
  const supports = (value) => (minSupport === null ? value > UPRISING_MEMBER_SUPPORT_MIN : value >= minSupport);
  const ballots = members.filter((member) => !member.isAttacked).map((member) => ({
    ...member,
    seats: seatsOf(member),
    vote: member.playerVote ?? (!member.atWar && supports(member.support) ? 'yes' : 'no')
  }));
  const total = sumSeats(ballots);
  const needed = Math.ceil(total / 2);
  const yes = sumSeats(ballots.filter((ballot) => ballot.vote === 'yes'));
  const open = sumSeats(ballots.filter((ballot) => ballot.vote === 'open'));
  return { ballots, total, needed, yes, open, passed: yes >= needed, canPass: yes + open >= needed, allFriendly: false, uprising: true };
}

export {
  UPRISING_LEGITIMACY_MONTHS,
  UPRISING_LOSING_WINDOW_TURNS,
  UPRISING_MEDIATION_INTERVAL_TURNS,
  UPRISING_MEMBER_SUPPORT_MIN,
  UPRISING_PROLONGED_WAR_MONTHS,
  assessUprisingLegitimacy,
  decideUprisingSettlement,
  isUprisingLosing,
  isUprisingMediationDue,
  isUprisingSettlementDue,
  tallyUprisingJoinVotes
};
