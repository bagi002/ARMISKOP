// Zajednička provjera za prečice tastature (REQ-SW-1091): dok se kuca u polje, tekstualnu ulogu ili uređivi
// sadržaj, kao i tokom sastavljanja znaka (IME), globalne prečice ne smiju reagovati.
const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const TEXT_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton']);

function isEditableTarget(target) {
  if (!target) return false;
  if (EDITABLE_TAGS.has(String(target.tagName ?? '').toUpperCase())) return true;
  if (target.isContentEditable) return true;
  const role = typeof target.getAttribute === 'function' ? target.getAttribute('role') : null;
  if (role && TEXT_ROLES.has(role)) return true;
  return Boolean(target.closest?.('[contenteditable=""], [contenteditable="true"]'));
}

function isTypingEvent(event) {
  return Boolean(event?.isComposing) || event?.keyCode === 229 || isEditableTarget(event?.target);
}

export { isEditableTarget, isTypingEvent };
