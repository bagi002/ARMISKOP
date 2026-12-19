// Cilj i ishod naredjenja na mapi (REQ-SW-351, REQ-SW-948).
// Oznaka formacije nema svoju celiju (cell = null), pa se uzima celija kopna ispod misa.
function cellOf(target) {
  return target?.cell ?? target?.city?.cell ?? target?.unit?.cell ?? target?.groundCell ?? undefined;
}

// Napad na jedinicu je prati; formacija na mapi nema polozaj, pa se napada celija na koju je kliknuto.
function buildAttackUnitPayload(target) {
  const hasCell = target.unit?.cell !== null && target.unit?.cell !== undefined;
  return hasCell || cellOf(target) === undefined
    ? { type: 'attack', targetGroupId: target.unitId }
    : { type: 'attack', targetCell: cellOf(target) };
}

const SKIP_LABELS = Object.freeze({
  reserve: 'u rezervnom sastavu',
  air: 'avijacija (premjesta se u bazu)',
  forced: 'u prinudnom povlacenju',
  noPath: 'bez puta do cilja'
});

// Jedinice koje nisu dobile naredjenje, sabrane preko svih izabranih grupa.
function describeSkippedUnits(results) {
  const parts = Object.entries(SKIP_LABELS).map(([key, label]) => {
    const count = results.reduce((sum, entry) => sum + (Number(entry?.[key]) || 0), 0);
    return count ? `${count} ${label}` : null;
  }).filter(Boolean);
  return parts.length ? `Nisu krenule: ${parts.join(', ')}.` : '';
}

// Greska jedne grupe ne prekida naredjenje ostalima; vraca zadnje jedinice mape, izostavljene i greske.
async function runForGroups(groups, work) {
  let units = null;
  const skipped = [];
  const errors = [];
  for (const node of groups) {
    try {
      const response = await work(node);
      units = response?.units ?? units;
      skipped.push(response?.skipped);
    } catch (error) {
      errors.push(groups.length > 1 ? `${node.name}: ${error.message}` : error.message);
    }
  }
  return { units, notice: describeSkippedUnits(skipped), error: [...new Set(errors)].join(' ') };
}

export { buildAttackUnitPayload, cellOf, describeSkippedUnits, runForGroups };
