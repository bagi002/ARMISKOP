const DEFAULT_STATE_COLOR = '#6b7a74';

function resolveStateColor(state) {
  return state?.color || DEFAULT_STATE_COLOR;
}

// Do dva inicijala za amblem drzave ("Nova Srbija" -> "NS").
function resolveStateInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length === 1 ? words[0].slice(0, 2) : `${words[0][0]}${words[1][0]}`;
  return letters.toUpperCase();
}

export { DEFAULT_STATE_COLOR, resolveStateColor, resolveStateInitials };
