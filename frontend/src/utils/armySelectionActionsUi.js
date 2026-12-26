import { resolveBatchFormationActions } from './armyBatchFormationUi.js';
import { resolveFormationAction } from './armyFormationUi.js';
import { resolveAreaError } from './armyTaskUi.js';

// Brze radnje nad izborom (REQ-SW-1469): sastav i popuna uz Stablo i Spisak, a prostor na Karti. Sve drugo je u „Još“.
const ZONE_ACTIONS = Object.freeze({
  reserve: { symbol: 'rezerva', label: 'U rezervni sastav', hint: 'Manje održavanje, ali jedinice ne idu u bitke' },
  activate: { symbol: 'aktiviraj', label: 'Aktiviraj', hint: 'Jedinice se vraćaju iz rezervnog sastava' }
});
// Radnja iz „Još“ koja već stoji među brzim radnjama se ne ponavlja.
const SAME_ACTION = Object.freeze({ reserve: ['reserve', 'formation'], activate: ['activate', 'formation'] });

const describeCount = (count, total) => (total > 1 ? `${count} jed.` : '');

// Prelaz između aktivnog i rezervnog sastava: nudi se samo smjer koji izbor stvarno može, a kod mješovitog izbora oba.
// node je izabrani čvor kada je izabran samo jedan; byNode kaže da oznaku nosi on, a ne svaka jedinica posebno.
function resolveZoneActions({ units, node = null }) {
  const counts = resolveBatchFormationActions(units);
  const own = resolveFormationAction(node);
  const make = (action, error = '', byNode = false) => ({ key: action, action, ...ZONE_ACTIONS[action], note: describeCount(counts[action], units.length), error, byNode });
  if (own && (own.action === 'activate' || own.disabledReason || !units.length)) return [make(own.action, own.disabledReason, true)];
  const actions = ['reserve', 'activate'].filter((action) => counts[action] > 0).map((action) => make(action, '', Boolean(own) && action === own.action));
  return actions.length ? actions : [make('reserve', units.length ? 'Izabrane jedinice već mijenjaju sastav.' : 'Izbor nema jedinica.')];
}

function resolveRefillAction({ missing, supply }) {
  const canRefill = supply.some((row) => row.missing > 0 && row.reserve > 0);
  const error = missing === 0 ? 'Izabrane jedinice su popunjene.' : canRefill ? '' : 'Rezerva nema vrstu naoružanja koja fali; naruči je u Nabavkama.';
  return { key: 'refill', symbol: 'popuna', label: 'Popuni', hint: 'Prebaci najbolje naoružanje iz Rezerve do pune formacije', error, isQuiet: true };
}

// Red radnji je stalan; zabranjena ostaje vidljiva sa razlogom. isQuiet: razlog je već na ploči, pa se ne ponavlja ispod.
function listMainActions({ index, roots, rows, area, hasMap, isMap, summary, node = null }) {
  const branchError = roots.some((id) => index.groupsById.get(id)?.branchKind) ? 'Vid vojske ostaje na vrhu vojske. Izaberi jedinice ili formacije ispod njega.' : '';
  const move = { key: 'move', symbol: 'premjesti', label: 'Premjesti', hint: 'Prebaci izbor u drugu formaciju', error: branchError };
  const create = { key: 'create', symbol: 'formacija', label: 'Nova formacija', hint: 'Napravi formaciju i odmah prebaci izbor u nju', error: branchError };
  const zones = resolveZoneActions({ units: summary.units, node });
  if (isMap) {
    return [move, {
      key: 'area', symbol: 'prostor', label: area.saved ? 'Prostor' : 'Zadaj prostor', error: resolveAreaError({ index, roots, rows, area, hasMap }),
      note: area.status ? `${area.status.inside} od ${area.status.total}` : '',
      hint: area.saved ? 'Stanje zadatog prostora, novi raspored ili nova granica' : 'Zaokruži na karti prostor koji formacija drži, a jedinice se same rasporede'
    }, create, ...zones];
  }
  return [
    move, create, ...zones, resolveRefillAction(summary),
    { key: 'upgrade', symbol: 'modernizuj', label: 'Modernizuj', hint: 'Slabije naoružanje se mijenja jačim iz Rezerve', error: summary.units.length ? '' : 'Izbor nema jedinica.', isQuiet: true },
    node ? { key: 'edit', symbol: 'izmjena', label: 'Izmijeni', hint: 'Naziv, nadređena grupa, tip i ljudstvo', error: '' } : null
  ].filter(Boolean);
}

// Do četiri dugmeta stoje u jednom redu, a više njih u dva ujednačena reda.
const countColumns = (total) => (total <= 4 ? total : Math.ceil(total / 2));

// „Još“ bez radnji koje su već među brzim.
function omitMainActions(sections, actions) {
  const shown = new Set(actions.flatMap(({ key }) => SAME_ACTION[key] ?? [key]));
  return sections.map((section) => ({ ...section, items: section.items.filter((item) => !shown.has(item.key)) })).filter((section) => section.items.length);
}

export { countColumns, listMainActions, omitMainActions, resolveZoneActions };
