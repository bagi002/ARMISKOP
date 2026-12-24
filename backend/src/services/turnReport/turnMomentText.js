import { countNoun } from '../../chronicle/chronicleFormat.js';
import { turnsText } from '../../chronicle/chroniclePeaceFormat.js';
import { TREATY_KINDS } from '../../../../shared/diplomacy/treatyPolicy.js';

// Veliki trenuci partije (REQ-SW-1439): objava rata, pad glavnog grada, nezavisnost, mir i savez, tim redom važnosti.
const MOMENT_KINDS = Object.freeze(['war', 'capital', 'independence', 'peace', 'alliance']);
const NAME_LIMIT = 4;

const idOf = (state) => (state?.id ? Number(state.id) : null);
const idsOf = (states) => states.map(idOf).filter(Boolean);
const capitalsOf = (event) => (event.payload.cities ?? []).filter((city) => city.isCapital);

function resolveMomentKind({ type, payload }) {
  if (type === 'war_start') return 'war';
  if (type === 'war_end' || (type === 'peace' && payload.endedWar)) return 'peace';
  if (type === 'confederation_left' || type === 'confederation_dissolved') return 'independence';
  if (type === 'city_occupied') return (payload.cities ?? []).some((city) => city.isCapital) ? 'capital' : null;
  if (type === 'diplo_treaty_signed') return payload.note?.startsWith(TREATY_KINDS.alliance.label) ? 'alliance' : null;
  return null;
}

// Strane događaja: ime i ID-jevi država; warSides su učesnici rata po stranama.
function resolveMomentSides({ type, payload }, warSides) {
  if (type === 'war_start' || type === 'war_end' || type === 'peace') {
    return [{ name: payload.sideA, stateIds: warSides?.A ?? [] }, { name: payload.sideB, stateIds: warSides?.B ?? [] }];
  }
  if (type === 'confederation_left') return [payload.state, payload.confederation].map((state) => ({ name: state.name, stateIds: idsOf([state]) }));
  if (type === 'confederation_dissolved') {
    return [{ name: 'Bivše članice', stateIds: idsOf(payload.members) }, { name: payload.confederation.name, stateIds: idsOf([payload.confederation]) }];
  }
  const pair = type === 'city_occupied' ? [payload.state, payload.other] : [payload.first, payload.second];
  return pair.map((state) => ({ name: state.name, stateIds: idsOf([state]) }));
}

function listShort(names) {
  const rest = names.length - NAME_LIMIT;
  return rest > 0 ? `${names.slice(0, NAME_LIMIT).join(', ')} i još ${rest}` : names.join(', ');
}

function momentTitle(kind, { type, payload }, [first, second]) {
  if (kind === 'war') return `${first.name} i ${second.name} su u ratu`;
  if (kind === 'peace') return `Mir: ${first.name} i ${second.name}`;
  if (kind === 'capital') return `Pao je glavni grad: ${capitalsOf({ payload }).map((city) => city.name).join(', ')}`;
  if (kind === 'independence') return type === 'confederation_left' ? `Nezavisna država: ${payload.state.name}` : `Konfederacija ${payload.confederation.name} više ne postoji`;
  return `${first.name} i ${second.name} sklapaju savez`;
}

// Jedna rečenica posljedice. own/near su imena mojih država, odnosno susjeda koje događaj pominje.
function momentConsequence(kind, { type, payload }, sides, { ownSides, near }) {
  if (kind === 'war') {
    if (ownSides.length === 1) return `Ratuješ protiv: ${listShort(sides[1 - ownSides[0]].states.map((state) => state.name)) || sides[1 - ownSides[0]].name}.`;
    return ownSides.length ? 'Tvoje države su na obje strane ovog rata.' : `Rat je uz tvoju granicu. Ratuje susjed: ${listShort(near)}.`;
  }
  if (kind === 'peace') return payload.warTurns > 0 ? `Trajanje rata „${payload.warName}“: ${turnsText(payload.warTurns)}.` : `Rat „${payload.warName}“ je završen.`;
  if (kind === 'capital') return `Grad je pod okupacijom države ${sides[0].name}.`;
  if (kind === 'independence') {
    if (type === 'confederation_dissolved') return `Samostalne su: ${listShort(payload.members.map((state) => state.name))}.`;
    return `U konfederaciji ${payload.confederation.name} ${payload.memberCount === 1 ? 'ostaje' : 'ostaju'} ${countNoun(payload.memberCount, 'članica', 'članice', 'članica')}.`;
  }
  return 'Kada jedna bude napadnuta, druga dobija poziv u pomoć.';
}

function momentLink(kind, { payload }, sides, ownIds) {
  if (kind === 'war' || kind === 'peace') return { kind: 'war', id: Number(payload.warId) };
  if (kind === 'capital') return { kind: 'city', id: Number(capitalsOf({ payload })[0].id) };
  const ids = sides.flatMap((side) => side.states.map((state) => state.id));
  return { kind: 'state', id: ids.find((id) => !ownIds.has(id)) ?? ids[0] };
}

export { MOMENT_KINDS, momentConsequence, momentLink, momentTitle, resolveMomentKind, resolveMomentSides };
