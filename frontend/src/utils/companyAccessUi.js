// Pregled kompanija po canUseGmTools (REQ-SW-603): igrac vidi samo status/cijene/kapacitet;
// GM zadrzava puni workspace (agent, uredi, finansije...).
const PLAY_COMPANY_SECTION_KEYS = Object.freeze(['overview', 'products']);
const GM_COMPANY_SECTION_KEYS = Object.freeze([
  'overview', 'products', 'production', 'contracts', 'finance', 'development', 'agent', 'edit'
]);

function resolveCompanySectionKeys(canUseGmTools) {
  return canUseGmTools ? GM_COMPANY_SECTION_KEYS : PLAY_COMPANY_SECTION_KEYS;
}

function resolveCompaniesBrowseMode(canUseGmTools) {
  return canUseGmTools ? 'workspace' : 'browse';
}

export {
  GM_COMPANY_SECTION_KEYS,
  PLAY_COMPANY_SECTION_KEYS,
  resolveCompaniesBrowseMode,
  resolveCompanySectionKeys
};
