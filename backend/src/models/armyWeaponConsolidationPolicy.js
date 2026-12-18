// Grupisanje naoruzanja po tipu (REQ-SW-895): cista logika planiranja bez baze.
// Ulaz je matrica jedne kategorije u jednoj zoni: jedinice { id, types: Map(tipKey -> kolicina) } i opis tipova
// typeInfo: Map(tipKey -> { name, points }). Kolicina kategorije po jedinici se nikad ne mijenja; samo se
// komadi mijenjaju mjesta medju jedinicama, pa se broj razlicitih tipova po jedinici smanjuje.

function cloneUnits(units) {
  return units.map((unit) => ({ id: Number(unit.id), types: new Map(unit.types) }));
}

function sumTypes(types) {
  let total = 0;
  for (const quantity of types.values()) total += quantity;
  return total;
}

function compareTypeKeys(typeInfo) {
  return (left, right) => {
    const leftInfo = typeInfo.get(left) ?? {};
    const rightInfo = typeInfo.get(right) ?? {};
    const byName = String(leftInfo.name ?? '').localeCompare(String(rightInfo.name ?? ''));
    if (byName !== 0) return byName;
    const byPoints = Number(rightInfo.points ?? 0) - Number(leftInfo.points ?? 0);
    return byPoints !== 0 ? byPoints : String(left).localeCompare(String(right));
  };
}

// Jaci tip prvi (poeni), pa ime: uz red jedinica po elitnosti grupisanje ne kvari raspored po rangu (REQ-SW-489).
function compareTypesByStrength(typeInfo) {
  const byName = compareTypeKeys(typeInfo);
  return (left, right) => Number(typeInfo.get(right)?.points ?? 0) - Number(typeInfo.get(left)?.points ?? 0) || byName(left, right);
}

// Citav skup jedinica: komadi se slozu po tipu (jaci tip prvi, isti model uzastopno), pa se jedinicama redom
// (najelitnija prva, eliteOf: Map(id -> nivo)) dodjeljuju uzastopni isjecci te liste (svaka u svojoj kolicini).
// Tako jedinica dobija najvise ceo niz tipova + 1 nepotpun na rubu, a elitnija jedinica jace naoruzanje.
function planConsolidationForScope(units, typeInfo, eliteOf = new Map()) {
  const elite = (unit) => Number(eliteOf.get(unit.id) ?? 1);
  const ordered = cloneUnits(units).sort((left, right) => elite(right) - elite(left) || left.id - right.id);
  const totals = new Map();
  for (const unit of ordered) {
    for (const [key, quantity] of unit.types) totals.set(key, (totals.get(key) ?? 0) + quantity);
  }
  const queue = [...totals.keys()].sort(compareTypesByStrength(typeInfo)).map((key) => ({ key, left: totals.get(key) }));
  let cursor = 0;
  return ordered.map((unit) => {
    let room = sumTypes(unit.types);
    const types = new Map();
    while (room > 0 && cursor < queue.length) {
      const take = Math.min(room, queue[cursor].left);
      types.set(queue[cursor].key, (types.get(queue[cursor].key) ?? 0) + take);
      queue[cursor].left -= take;
      room -= take;
      if (queue[cursor].left === 0) cursor += 1;
    }
    return { id: unit.id, types };
  });
}

// Zeljeni sastav jedinice: tipovi se biraju po dostupnosti u cijelom skupu (najzastupljeniji prvi), uz prednost
// tipova koje jedinica vec ima, dok se ne popuni njena kolicina.
function resolveWantedTypes(target, totals) {
  const need = sumTypes(target.types);
  const keys = [...totals.keys()].sort((left, right) => {
    const byReach = Math.min(totals.get(right), need) - Math.min(totals.get(left), need);
    if (byReach !== 0) return byReach;
    const byOwn = (target.types.get(right) ?? 0) - (target.types.get(left) ?? 0);
    return byOwn !== 0 ? byOwn : String(left).localeCompare(String(right));
  });
  const wanted = new Map();
  let left = need;
  for (const key of keys) {
    if (left <= 0) break;
    const take = Math.min(left, totals.get(key));
    wanted.set(key, take);
    left -= take;
  }
  return wanted;
}

function addQuantity(types, key, quantity) {
  const next = (types.get(key) ?? 0) + quantity;
  if (next > 0) types.set(key, next);
  else types.delete(key);
}

// Donor daje komade trazenog tipa, a dobija isto toliko komada iz "izlaznog skupa" ciljne jedinice;
// prednost imaju tipovi koje donor vec drzi, da njemu ne naraste broj tipova.
function giveBack(pool, donor, wantedCount) {
  let remaining = wantedCount;
  const keys = [...pool.keys()].sort((left, right) => {
    const byHeld = (donor.types.get(right) ?? 0) - (donor.types.get(left) ?? 0);
    return byHeld !== 0 ? byHeld : pool.get(right) - pool.get(left);
  });
  for (const key of keys) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, pool.get(key));
    addQuantity(donor.types, key, take);
    addQuantity(pool, key, -take);
    remaining -= take;
  }
}

// Jedna jedinica: zamjenjuje svoje komade rijetkih tipova komadima najzastupljenijih tipova od ostalih jedinica
// (komad za komad); mijenja se samo ako se time smanji broj njenih tipova.
function planConsolidationForUnit(targetId, units, typeInfo) {
  const state = cloneUnits(units);
  const target = state.find((unit) => unit.id === Number(targetId));
  if (!target) return state;
  const totals = new Map();
  for (const unit of state) {
    for (const [key, quantity] of unit.types) totals.set(key, (totals.get(key) ?? 0) + quantity);
  }
  const wanted = resolveWantedTypes(target, totals);
  if (wanted.size >= target.types.size) return state;

  const pool = new Map();
  for (const [key, quantity] of target.types) {
    if (quantity > (wanted.get(key) ?? 0)) pool.set(key, quantity - (wanted.get(key) ?? 0));
  }
  for (const [key, quantity] of pool) addQuantity(target.types, key, -quantity);
  const donors = state.filter((unit) => unit !== target);
  for (const [key, count] of wanted) {
    let missing = count - (target.types.get(key) ?? 0);
    const holders = donors
      .filter((donor) => (donor.types.get(key) ?? 0) > 0)
      .sort((left, right) => left.types.get(key) - right.types.get(key) || left.id - right.id);
    for (const donor of holders) {
      if (missing <= 0) break;
      const take = Math.min(missing, donor.types.get(key));
      addQuantity(donor.types, key, -take);
      addQuantity(target.types, key, take);
      giveBack(pool, donor, take);
      missing -= take;
    }
  }
  return state;
}

function countTypes(units) {
  return units.reduce((sum, unit) => sum + unit.types.size, 0);
}

export { compareTypeKeys, countTypes, planConsolidationForScope, planConsolidationForUnit };
