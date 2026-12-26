import { resolveMoveError } from './armyFormationMoveUi.js';

// Poslovi jedine ploče desno u Rasporedu (REQ-SW-1417). Bez izbora ploča nosi osnovni posao: cijelu vojsku uz Stablo i
// Spisak, a na Karti spisak formacija ili reorganizaciju. Uz izbor nosi izbor ili jednu započetu radnju nad njim.
const HOME = Object.freeze({ army: 'army', list: 'list', reorganize: 'reorganize' });
const HOME_LABELS = Object.freeze({ army: 'Cijela vojska', list: 'Formacije', reorganize: 'Reorganizacija' });

const resolveHome = ({ isMap, wantsReorganization }) => {
  if (!isMap) return HOME.army;
  return wantsReorganization ? HOME.reorganize : HOME.list;
};

function resolveTask({ home, step = null, hasSelection, isAreaActive = false, hasArea = false, isBorderActive = false }) {
  // Pomjerena granica se ne tiče izbora: ploča je drži otvorenu dok se ne potvrdi ili poništi.
  if (isBorderActive) return 'borders';
  if (!hasSelection) return home;
  if (isAreaActive) return 'area';
  // Prostor se zadaje na karti; prekinuto crtanje bez zadatog prostora vraća na izbor.
  if (step === 'area' && (home === HOME.army || !hasArea)) return 'selection';
  // Spisak uz sačuvan izbor postoji samo na Karti; u Stablu i Spisku je lijevo od ploče.
  if (step === HOME.list) return home === HOME.army ? 'selection' : HOME.list;
  return step ?? 'selection';
}

// Razlog zašto se izboru ne može zadati prostor; prazno kada može.
function resolveAreaError({ index, roots, rows, area, hasMap }) {
  if (area.isAvailable) return '';
  if (!hasMap) return 'Prostor traži kartu partije.';
  if (roots.length !== 1) return 'Prostor se zadaje samo jednoj formaciji.';
  const group = index.groupsById.get(roots[0]);
  if (group.branchKind) return 'Prostor se zadaje formaciji, ne cijelom vidu vojske.';
  if (group.type !== 'holding') return 'Prostor se zadaje formaciji, ne pojedinačnoj jedinici.';
  const row = rows.find((entry) => entry.id === roots[0]);
  if (!row) return 'Formacija nije u prikazanom vidu vojske.';
  return row.unitCount ? 'Ovoj formaciji trenutno ne možeš izdati naređenje.' : 'Formacija nema jedinica.';
}

// Ishod koji najviše popravlja raspored, za ulaz u reorganizaciju iz spiska formacija.
function describeBestMode(modes) {
  const [best] = modes.filter((mode) => mode.moves.length).sort((left, right) => left.farAfter - right.farAfter || left.moves.length - right.moves.length);
  if (!best) return 'Formacije su već raspoređene najbolje što se može.';
  const result = best.farBefore === best.farAfter ? `daleko ostaje ${best.farAfter}` : `daleko ${best.farBefore} → ${best.farAfter}`;
  return `${best.label}: ${best.moves.length} izmj., ${result}`;
}

// Koje formacije i koji njihovi podređeni prolaze pretragu i filter; null znači da ništa nije zadato.
function resolveListMatches(layout, matched, visibleRows) {
  if (!matched) return null;
  const members = new Set(layout.flatMap((entry) => entry.members).filter((member) => matched.has(member.id)).map((member) => member.id));
  return { formations: new Set(visibleRows.filter((row) => row.kind === 'formation').map((row) => row.id)), members };
}

const canReceive = (index, roots, targetId) => roots.length > 0 && !resolveMoveError(index, roots, targetId);

export { HOME, HOME_LABELS, canReceive, describeBestMode, resolveAreaError, resolveHome, resolveListMatches, resolveTask };
