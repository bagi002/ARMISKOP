import { shiftGreenColors } from './themeColorShift';

// Vizuelna tema aplikacije (REQ-SW-234): "standard" ili "pink". Tema "pink" menja zelene boje
// u ucitanim CSS pravilima i pamti originale da bi ih vratila; boje drzava iz podataka se ne diraju.
const THEME_STORAGE_KEY = 'armiskop.visualTheme';
const THEMES = ['standard', 'pink'];

const shiftedRules = [];
const visitedRules = new WeakSet();
let activeTheme = 'standard';
let observer = null;
let scheduled = false;

function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.includes(stored) ? stored : 'standard';
  } catch {
    return 'standard';
  }
}

function storeTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Tema vazi i bez pamcenja ako localStorage nije dostupan.
  }
}

function shiftRule(rule) {
  if (visitedRules.has(rule)) return;
  visitedRules.add(rule);
  const originals = [];
  for (const property of Array.from(rule.style)) {
    const value = rule.style.getPropertyValue(property);
    const shifted = shiftGreenColors(value);
    if (shifted === value) continue;
    const priority = rule.style.getPropertyPriority(property);
    originals.push({ property, value, priority });
    rule.style.setProperty(property, shifted, priority);
  }
  if (originals.length > 0) shiftedRules.push({ rule, originals });
}

function walkRules(rules) {
  for (const rule of Array.from(rules)) {
    if (rule.style) shiftRule(rule);
    if (rule.cssRules) walkRules(rule.cssRules);
  }
}

function shiftAllStylesheets() {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walkRules(sheet.cssRules);
    } catch {
      // Stilovi sa drugog domena (npr. fontovi) nisu dostupni za citanje.
    }
  }
}

function restoreAllStylesheets() {
  for (const { rule, originals } of shiftedRules.splice(0)) {
    originals.forEach(({ property, value, priority }) => rule.style.setProperty(property, value, priority));
    visitedRules.delete(rule);
  }
}

// Vite pri izmeni CSS-a ubacuje nove stilove; tema "pink" ih obradjuje cim se pojave.
function watchNewStylesheets() {
  if (observer) return;
  observer = new MutationObserver(() => {
    if (activeTheme !== 'pink' || scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (activeTheme === 'pink') shiftAllStylesheets();
    });
  });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
}

function applyVisualTheme(theme) {
  const next = THEMES.includes(theme) ? theme : 'standard';
  activeTheme = next;
  document.documentElement.dataset.theme = next;
  storeTheme(next);
  if (next === 'pink') {
    shiftAllStylesheets();
    watchNewStylesheets();
  } else {
    restoreAllStylesheets();
  }
  return next;
}

function getVisualTheme() {
  return activeTheme;
}

function installVisualTheme() {
  applyVisualTheme(readStoredTheme());
  window.addEventListener('load', () => {
    if (activeTheme === 'pink') shiftAllStylesheets();
  });
}

export { applyVisualTheme, getVisualTheme, installVisualTheme };
