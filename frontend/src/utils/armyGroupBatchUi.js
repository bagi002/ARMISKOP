import { resolveArmyGroupDisplayName } from './armyGroupNameUi.js';
import { formatRoundedNumber } from './displayNumber.js';
import { resolveEliteLabel } from '../../../shared/weapons/unitElitePolicy.js';

// Poruke o ishodu grupne radnje (REQ-SW-1360); brojevi dolaze iz odgovora servera (`army.batch`).
const nameOf = (army, id) => resolveArmyGroupDisplayName(army.groups.find((group) => Number(group.id) === Number(id)) ?? { name: '' });
const withRemoved = (text, removed = []) => (removed.length ? `${text} Uklonjeno praznih formacija: ${removed.length}.` : text);
const skippedNote = (skipped) => (skipped > 0 ? ` Preskočeno: ${formatRoundedNumber(skipped)} (već su u tom stanju ili zavise od nadređene formacije).` : '');

const DESCRIBE = Object.freeze({
  move: ({ moves }, after, { applied, removed }) => {
    const parents = new Set(moves.map((move) => move.parentGroupId));
    const [parentId] = parents;
    const goal = parents.size > 1 ? 'po prijedlogu' : parentId === null ? 'na vrh vojske' : `u „${nameOf(after, parentId)}“`;
    return withRemoved(`Premješteno ${goal}: ${formatRoundedNumber(applied)}.`, removed);
  },
  createFormation: (_payload, after, { formationId, removed }) => withRemoved(`Napravljena je formacija „${nameOf(after, formationId)}“.`, removed),
  refill: (_payload, _after, { applied }) => (applied > 0
    ? `Popuna iz Rezerve: ${formatRoundedNumber(applied)} kom prebačeno u izabrane jedinice.`
    : 'Ništa nije prebačeno: izbor je popunjen ili Rezerva nema odgovarajuće naoružanje.'),
  upgrade: (_payload, _after, { applied }) => (applied > 0
    ? `Modernizacija iz Rezerve: zamijenjeno ${formatRoundedNumber(applied)} kom.`
    : 'Rezerva nema jače naoružanje za izabrane jedinice.'),
  elite: ({ eliteLevel }, _after, { applied }) => `Rang „${resolveEliteLabel(eliteLevel)}“ postavljen: ${formatRoundedNumber(applied)} jed.`,
  autoRefill: ({ enabled }, _after, { applied }) => `Automatska popuna ${enabled ? 'uključena' : 'isključena'}: ${formatRoundedNumber(applied)} jed.`,
  formation: ({ formationAction }, _after, { applied, skipped }) => (formationAction === 'reserve'
    ? `U rezervni sastav ulazi: ${formatRoundedNumber(applied)} jed.` : `Aktivira se: ${formatRoundedNumber(applied)}.`) + skippedNote(skipped),
  borders: ({ orders }) => `Nove granice su zadate.${orders.length ? ` Kreće jedinica: ${formatRoundedNumber(orders.length)}.` : ''}`,
  area: ({ area, groupIds }, after) => `${nameOf(after, groupIds[0])}: prostor je ${area ? 'zadat' : 'uklonjen'}.`
});

function describeGroupBatch(payload) {
  return (_before, after) => DESCRIBE[payload.action](payload, after, after.batch ?? {});
}

export { describeGroupBatch };
