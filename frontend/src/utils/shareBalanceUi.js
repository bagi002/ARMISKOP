// Raspodjela koja uvijek daje tačno 100% (REQ-SW-1419). Jednu stavku mijenja igrač, a ostale se ravnomjerno poravnaju.
// Računa se u cijelim jedinicama (1 = `step`), pa nema grešaka zaokruživanja. `base` je raspodjela prije pomjeranja te
// stavke: vraćanje klizača na početnu vrijednost zato vraća i sve ostale.
const TOTAL = 100;

const toUnits = (value, step) => Math.round((Number(value) || 0) / step);
const fromUnits = (units, step) => Number((units * step).toFixed(4));

function prepare({ base, key, minimums = {}, locked = new Set(), step = 1, hasPool = false }) {
  const total = toUnits(TOTAL, step);
  const others = Object.keys(base).filter((entry) => entry !== String(key)).map((entry) => {
    const units = toUnits(base[entry], step);
    const isLocked = locked.has(entry);
    return { key: entry, units, isLocked, room: isLocked ? 0 : Math.max(0, units - toUnits(minimums[entry], step)) };
  });
  return { total, others, sum: others.reduce((acc, entry) => acc + entry.units, 0), step, hasPool };
}

// Koliko stavka smije da ide: najviše dok ostale imaju šta da daju, najmanje do svog minimuma.
// Bez neraspoređenog dijela višak mora neko da primi, pa sa svim zaključanim stavkama nema pomjeranja.
function shareLimits(options) {
  const { total, others, sum, step, hasPool } = prepare(options);
  const max = Math.max(0, total - sum + others.reduce((acc, entry) => acc + entry.room, 0));
  const minimum = Math.min(max, toUnits(options.minimums?.[options.key], step));
  const canGive = hasPool || others.some((entry) => !entry.isLocked);
  return { min: fromUnits(canGive ? minimum : max, step), max: fromUnits(max, step) };
}

// Ravnomjerno: svako daje ili prima isto, a ko dođe do granice ispada iz daljeg dijeljenja. Ostatak ide najvećima.
function spreadEvenly(entries, amount, roomOf) {
  const left = new Map(entries.map((entry) => [entry.key, roomOf(entry)]));
  const parts = new Map(entries.map((entry) => [entry.key, 0]));
  const order = [...entries].sort((a, b) => b.units - a.units);
  let rest = amount;
  while (rest > 0) {
    const open = order.filter((entry) => left.get(entry.key) > 0);
    if (!open.length) break;
    const even = Math.floor(rest / open.length);
    const receivers = even ? open : open.slice(0, rest);
    receivers.forEach((entry) => {
      const part = Math.min(even || 1, left.get(entry.key));
      parts.set(entry.key, parts.get(entry.key) + part);
      left.set(entry.key, left.get(entry.key) - part);
      rest -= part;
    });
  }
  return parts;
}

// Nova raspodjela kad `key` dobije `target`. Sa `hasPool` zbir smije biti manji od 100: prvo se troši neraspoređeni dio,
// a smanjenje se vraća u njega. `isLimited` znači da je tražena vrijednost bila van granica.
function balanceShares(options) {
  const { base, key, target, step = 1 } = options;
  const { total, others, sum, hasPool } = prepare(options);
  const wanted = toUnits(target, step);
  const isStart = wanted === toUnits(base[key], step) && (hasPool ? sum + wanted <= total : sum + wanted === total);
  if (isStart) return { shares: { ...base, [key]: fromUnits(wanted, step) }, value: fromUnits(wanted, step), isLimited: false };
  const { min, max } = shareLimits(options);
  const units = Math.min(toUnits(max, step), Math.max(toUnits(min, step), wanted));
  const gap = total - sum - units;
  let parts = new Map();
  if (gap < 0) parts = spreadEvenly(others, -gap, (entry) => entry.room);
  else if (gap > 0 && !hasPool) parts = spreadEvenly(others.filter((entry) => !entry.isLocked), gap, () => total);
  const sign = gap < 0 ? -1 : 1;
  const shares = { ...base, [key]: fromUnits(units, step) };
  others.forEach((entry) => { shares[entry.key] = fromUnits(entry.units + sign * (parts.get(entry.key) ?? 0), step); });
  return { shares, value: fromUnits(units, step), isLimited: units !== wanted };
}

// Zašto je klizač stao: `noun` je „kase“ ili „vojske“.
function describeShareLimit({ label, target, min, max, minimum = 0, noun = 'kase', allLocked = false }) {
  if (allLocked && target !== max) return `Sve ostale ${noun} su zaključane, pa se ${label} ne može mijenjati.`;
  if (target > max) return `${label} može najviše ${max}%: ostale ${noun} su zaključane ili su na svom minimumu.`;
  if (target < min) return minimum > 0 ? `${label} ne može ispod minimuma od ${min}%, jer time pokriva obaveze.` : `${label} ne može ispod ${min}%.`;
  return '';
}

export { balanceShares, describeShareLimit, shareLimits };
