// Vizuelna tema aplikacije (REQ-SW-234, REQ-SW-593): "standard" ili "pink". Tema su druge vrijednosti istih tokena u
// ks-tokens.css pod :root[data-theme='pink'], pa je dovoljno postaviti data-theme i zapamtiti izbor.
const THEME_STORAGE_KEY = 'armiskop.visualTheme';
const THEMES = ['standard', 'pink'];

let activeTheme = 'standard';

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

function applyVisualTheme(theme) {
  const next = THEMES.includes(theme) ? theme : 'standard';
  activeTheme = next;
  document.documentElement.dataset.theme = next;
  storeTheme(next);
  return next;
}

function getVisualTheme() {
  return activeTheme;
}

function installVisualTheme() {
  applyVisualTheme(readStoredTheme());
}

export { applyVisualTheme, getVisualTheme, installVisualTheme };
