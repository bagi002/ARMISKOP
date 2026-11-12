// Prikaz bitke susreta (REQ-SW-354, REQ-SW-360): odnos trenutne i referentne snage prema pragu poraza.
function formatPercent(ratio) {
  return `${Math.round(Math.max(0, ratio) * 100)}%`;
}

function resolveContactSideStatus(side) {
  const reference = Number(side?.reference) || 0;
  const ratio = reference > 0 ? Number(side.strength) / reference : 0;
  const breakRatio = Number(side?.breakRatio) || 0;
  return {
    ratio,
    fillPercent: Math.min(100, Math.max(0, ratio * 100)),
    thresholdPercent: Math.min(100, Math.max(0, breakRatio * 100)),
    percentLabel: formatPercent(ratio),
    thresholdLabel: formatPercent(breakRatio),
    isBroken: reference > 0 && ratio <= breakRatio
  };
}

// Novo ime bitke: prazno ili isto kao staro ne salje se.
function resolveBattleRename(currentName, draft) {
  const name = String(draft ?? '').trim();
  if (!name) return { name: null, error: 'Naziv bitke je obavezan.' };
  if (name.length > 120) return { name: null, error: 'Naziv bitke moze imati najvise 120 znakova.' };
  if (name === currentName) return { name: null, error: '' };
  return { name, error: '' };
}

export { formatPercent, resolveBattleRename, resolveContactSideStatus };
