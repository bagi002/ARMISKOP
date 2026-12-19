// Varijanta dizajn sistema po ruti (REQ-002, REQ-SW-951): "stab" za vojske, ratove i bitke i vojni market, inace "atlas".
// Obje varijante su skupovi istih --ui-* tokena; html[data-ui-variant] bira skup, pa je dijele i portali.
// Na mapi ruta ostaje Atlas, a vojni dijelovi sami nose data-ui-variant="stab" (REQ-SW-955).
const UI_VARIANTS = ['atlas', 'stab'];
const STAB_ROUTE = /^\/simulations\/[^/]+\/(?:armies|wars|market)(?:\/|$)/;

function resolveUiVariant(pathname) {
  return STAB_ROUTE.test(pathname ?? '') ? 'stab' : 'atlas';
}

function setUiVariant(variant, root = document.documentElement) {
  const next = UI_VARIANTS.includes(variant) ? variant : 'atlas';
  root.dataset.uiVariant = next;
  return next;
}

function applyUiVariant(pathname, root = document.documentElement) {
  return setUiVariant(resolveUiVariant(pathname), root);
}

export { UI_VARIANTS, applyUiVariant, resolveUiVariant, setUiVariant };
