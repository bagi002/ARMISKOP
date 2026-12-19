import { SIMULATION_NAV_GROUPS, buildNavGroups } from './simulationNavigation.js';
import { isTypingEvent } from './keyboardTargetUi.js';
import { resolveCurrentMonthName, resolveCurrentYear } from './simulationDate.js';

// Ljuska partije (REQ-SW-572): komandna traka, precice tastature, meni pauze i sazetak za HUD.
// Precice 1-9 vode na najcesce ekrane, a M uvijek na mapu.
const NAV_SHORTCUTS = Object.freeze({
  home: '1', map: '2', states: '3', armies: '4', wars: '5', diplomacy: '6', un: '7', chronicle: '8', statistics: '9'
});
const EXTRA_SHORTCUTS = Object.freeze({ m: 'map', M: 'map' });

// Prvi segment putanje poslije /simulations/:id -> stavka menija (detalji pripadaju svojoj listi).
const SEGMENT_TO_NAV = Object.freeze({ economy: 'cities' });

// search: "?mine=1" na /armies ili /cities oznacava Moje vojske / Moji gradovi (REQ-SW-599, REQ-SW-632).
// U play meniju detalj moje drzave i moje vojske pripada stavkama "Moja drzava" i "Moje vojske" (REQ-SW-953).
function resolveActiveNavKey(pathname, search = '', { navProfile = 'full', ownsState, ownsArmy } = {}) {
  const match = /^\/simulations\/\d+(?:\/([^/]+))?(?:\/(\d+))?/.exec(pathname ?? '');
  if (!match) return null;
  const segment = match[1] ?? '';
  if (!segment) return 'home';
  if (SEGMENT_TO_NAV[segment]) return SEGMENT_TO_NAV[segment];
  const mine = new URLSearchParams(search).get('mine') === '1';
  if (segment === 'armies' && mine) return 'my-armies';
  if (segment === 'cities' && mine) return 'my-cities';
  if (navProfile === 'play' && match[2]) {
    if (segment === 'states' && ownsState?.(match[2])) return 'my-state';
    if (segment === 'armies' && ownsArmy?.(match[2])) return 'my-armies';
  }
  const known = SIMULATION_NAV_GROUPS.some((group) => group.items.some((item) => item.routeSuffix === `/${segment}`));
  return known ? segment : null;
}

// Grupe trake za profil menija moda (REQ-SW-598); precice 1-9 postoje u oba profila.
function buildRailGroups(profile = 'full') {
  return buildNavGroups(profile).map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, shortcut: NAV_SHORTCUTS[item.key] ?? null }))
  }));
}

function findNavItem(key) {
  for (const group of SIMULATION_NAV_GROUPS) {
    const item = group.items.find((entry) => entry.key === key);
    if (item) return item;
  }
  return null;
}

// Taster -> stavka menija ili null.
function resolveShortcutItem(key) {
  const navKey = EXTRA_SHORTCUTS[key] ?? Object.keys(NAV_SHORTCUTS).find((entry) => NAV_SHORTCUTS[entry] === key);
  return navKey ? findNavItem(navKey) : null;
}

// Precice i Esc ne smiju smetati kucanju u polja, modalima ni kombinacijama sa Ctrl/Alt/Meta.
function shouldHandleShellKey({ isEditable, hasOpenDialog, hasModifier }) {
  return !isEditable && !hasOpenDialog && !hasModifier;
}

// "Zavrsi potez" u Single playeru (REQ-SW-580): Enter ili razmak, osim kada je fokus na kontroli, u polju ili u prozoru.
// Razmak je jednokarakterna prečica, pa radi samo kad su takve prečice uključene bez Shift-a (REQ-SW-1091).
const END_TURN_KEYS = new Set(['Enter', ' ']);
const CONTROL_TAGS = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY']);
// Kontrole bez nativne oznake (npr. grad na mapi) prepoznaju se po ulozi.
const CONTROL_ROLES = new Set(['button', 'link', 'tab', 'menuitem', 'option', 'checkbox', 'radio', 'switch', 'slider', 'treeitem']);

function isEndTurnKey({ key, targetTag, isEditable = false, hasOpenDialog = false, hasModifier = false, isRepeat = false, allowSpace = true }) {
  // Zadrzan taster ne smije zavrsiti jos jedan potez.
  if (isRepeat || !END_TURN_KEYS.has(key)) return false;
  if (key === ' ' && !allowSpace) return false;
  if (CONTROL_TAGS.has(String(targetTag ?? '').toUpperCase())) return false;
  return shouldHandleShellKey({ isEditable, hasOpenDialog, hasModifier });
}

// Događaj tastature završava potez samo ako ga nijedna kontrola nije već obradila (preventDefault), npr. red tabele
// koji Enter bira ili otvara (REQ-SW-1184).
function isEndTurnEvent(event, { hasOpenDialog = false, allowSpace = true } = {}) {
  if (event.defaultPrevented) return false;
  const target = event.target;
  if (CONTROL_ROLES.has(target?.getAttribute?.('role'))) return false;
  return isEndTurnKey({
    key: event.key,
    targetTag: target?.tagName,
    isEditable: isTypingEvent(event),
    hasOpenDialog,
    hasModifier: event.ctrlKey || event.altKey || event.metaKey,
    isRepeat: event.repeat,
    allowSpace
  });
}

// Sazetak za HUD: u modu sa sjedistima budzet izabrane drzave igraca (bez izbora zbir njegovih), u GM-u sve drzave (bez UN-a).
// Dok vlasnistvo nije poznato ili igrac nema drzavu, budzet je null, pa se tudji iznosi ne prikazuju (REQ-SW-953).
function summarizeHud(simulation, { usesSeats = false, ownsState = () => true, isLoading = false, activeStateId = null } = {}) {
  if (!simulation) return null;
  const states = (simulation.states ?? []).filter((state) => !state.isUnEntity);
  const counted = usesSeats ? states.filter((state) => ownsState(state.id) && (!activeStateId || Number(state.id) === Number(activeStateId))) : states;
  const budget = counted.reduce((sum, state) => sum + (Number(state.startingBudgetEur) || 0), 0);
  return {
    name: simulation.name,
    mode: simulation.mode,
    turnNumber: Number(simulation.turnNumber) || 0,
    dateLabel: `${resolveCurrentMonthName(simulation.currentMonth)} ${resolveCurrentYear(simulation)}`,
    budget: isLoading || (usesSeats && counted.length === 0) ? null : budget,
    budgetLabel: usesSeats ? 'Budžet' : 'Ukupan budžet',
    stateCount: counted.length
  };
}

export {
  NAV_SHORTCUTS,
  buildRailGroups,
  isEndTurnEvent,
  isEndTurnKey,
  resolveActiveNavKey,
  resolveShortcutItem,
  shouldHandleShellKey,
  summarizeHud
};
