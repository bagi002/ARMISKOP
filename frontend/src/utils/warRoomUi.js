// Ratna soba (REQ-SW-590, UI-09): pokazatelji ratova kao StatTile i strane rata u bojama drzava.

const TONE_BY_WAR_TONE = Object.freeze({
  active: 'gold', attacker: 'red', defender: 'blue', danger: 'red', success: 'green', neutral: 'neutral', 'side-a': 'red', 'side-b': 'blue'
});
const SIDE_FALLBACK = Object.freeze({ A: 'var(--ui-red)', B: 'var(--ui-blue)' });

function toWarStatTiles(tiles) {
  return (tiles ?? []).map((tile) => ({
    key: tile.key ?? tile.label,
    label: tile.label,
    value: tile.value,
    hint: tile.hint ?? null,
    tone: TONE_BY_WAR_TONE[tile.tone] ?? 'neutral'
  }));
}

// Boja strane: prvi aktivni ucesnik sa bojom drzave, inace prvi sa bojom, inace boja strane (A crveno, B plavo).
function resolveWarSideColor(participants, sideKey) {
  const list = participants ?? [];
  const active = list.find((participant) => participant.status !== 'exited' && participant.stateColor);
  return active?.stateColor ?? list.find((participant) => participant.stateColor)?.stateColor ?? SIDE_FALLBACK[sideKey] ?? 'var(--ui-dim)';
}

export { resolveWarSideColor, toWarStatTiles };
