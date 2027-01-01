import {
  PERSONNEL_LIMITS, SOLDIER_SALARY, STAFFING_TABLE, WEAPON_CATEGORY_ORDER, resolveDefaultPersonnel, resolveStaffingFill, resolveUnitTypeLabel
} from '../weapons/unitFormationPolicy.js';
import { resolveEliteLabel } from '../weapons/unitElitePolicy.js';
import { AIR_UNIT_TYPES, canFormAirBranch } from './branchBalancePolicy.js';
import { resolveNewUnitRank } from './generalRankPolicy.js';
import { HEAVY_UNIT_TYPES, resolveReserveSoldierNeeds } from './generalReserveNeeds.js';

// Popuna i regrutacija (REQ-SW-395). army.groups: { id, parentId, type, isDefault, unitType, personnel,
// zone, phase, engagedBattleId, name, counts: { kategorija: komada }, capacity: { kategorija: maksimum } | null }.
const UNARMED_TOLERANCE = 0.1;
const MAX_NEW_UNITS = 3;

function activeUnits(army) {
  return army.groups.filter((group) => group.type === 'unit' && !group.isDefault && group.zone === 'active' && !group.phase);
}

function fillOf(group) {
  if (!group.capacity) return null;
  return resolveStaffingFill(WEAPON_CATEGORY_ORDER.map((category) => ({ current: group.counts[category] ?? 0, maximum: group.capacity[category] ?? 0 })));
}

// Jedinice koje popuna smije dirati: ne u bici, ne u fazi ulaska/izlaska, sa poznatim kapacitetom (REQ-SW-732).
function refillUnits(army) {
  return army.groups.filter((group) => group.type === 'unit' && !group.isDefault && !group.phase && !group.engagedBattleId
    && (group.zone === 'active' || group.zone === 'formation') && group.capacity)
    .sort((left, right) => Number(left.zone !== 'active') - Number(right.zone !== 'active'));
}

// Prag vazi po kategoriji (REQ-SW-499): ukupna popunjenost je u komadima, pa bi puske sakrile prazno tesko
// naoruzanje. Popunjavaju se i jedinice rezervnog sastava (nisu u bici ni u fazi ulaska/izlaska). Rezerva se
// trosi redom jedinica (REQ-SW-515), pa jedinica kojoj nista ne ostane ne dobija praznu radnju.
function planRefill(army, params) {
  const threshold = params.fillThresholdPercent / 100;
  const reserve = { ...army.reserveCounts };
  const units = refillUnits(army);
  const actions = [];
  units.forEach((group) => {
    const lacking = WEAPON_CATEGORY_ORDER.filter((category) => {
      const maximum = group.capacity[category] ?? 0;
      return maximum > 0 && (group.counts[category] ?? 0) < maximum * threshold && (reserve[category] ?? 0) > 0;
    });
    if (!lacking.length) return;
    lacking.forEach((category) => {
      const gap = Math.max(0, (group.capacity[category] ?? 0) - (group.counts[category] ?? 0));
      reserve[category] = Math.max(0, (reserve[category] ?? 0) - gap);
    });
    actions.push({
      groupId: group.id, name: group.name,
      reason: `${group.name}: popunjenost ${Math.round(fillOf(group) * 100)}%, fali ${lacking.join(', ')}`
    });
  });
  return actions;
}

function clampPersonnel(value) {
  return Math.min(PERSONNEL_LIMITS.max, Math.max(PERSONNEL_LIMITS.min, Math.floor(value)));
}

// Dopuna do min(velicina tipa, puske), otpustanje nenaoruzanih preko 10%, nova pjesadija od pusaka u Rezervi.
function planRecruit(army, params) {
  let salaryLeft = Math.max(0, army.spendable) * params.budgetSharePercent / 100;
  const actions = [];
  const skipped = [];
  const units = activeUnits(army).filter((group) => !group.engagedBattleId);
  // Nenaoruzani se otpustaju samo kada puske ne stizu (nema ih u Rezervi, u ugovorima, a kupovina je iskljucena).
  const riflesExpected = army.buyEnabled || (army.reserveCounts.small_arms ?? 0) > 0 || (army.pendingByCategory.small_arms ?? 0) > 0;
  (riflesExpected ? [] : units).forEach((group) => {
    const rifles = group.counts.small_arms ?? 0;
    const armedLimit = Math.ceil(rifles * (1 + UNARMED_TOLERANCE));
    if (group.personnel > PERSONNEL_LIMITS.min && group.personnel > armedLimit) {
      const personnel = clampPersonnel(armedLimit);
      if (personnel < group.personnel) {
        actions.push({ kind: 'staff', groupId: group.id, personnel, reason: `${group.name}: otpušteno ${group.personnel - personnel} nenaoružanih` });
      }
    }
  });
  // Oslabljene jedinice: prvo ljudi do formacije (puske stizu refill-om posle staff), inace min(formacija, puske) (REQ-SW-561).
  const additions = units.map((group) => {
    const formation = resolveDefaultPersonnel(group.unitType, army.formationScale);
    const rifles = group.counts.small_arms ?? 0;
    const target = Math.min(formation, riflesExpected ? formation : rifles);
    const add = target > group.personnel && target >= PERSONNEL_LIMITS.min ? target - group.personnel : 0;
    return { group, add };
  }).filter((entry) => entry.add > 0).sort((left, right) => right.add - left.add);
  additions.forEach(({ group, add }) => {
    const affordable = Math.floor(salaryLeft / SOLDIER_SALARY.active);
    const count = Math.min(add, affordable);
    if (count <= 0) {
      skipped.push(`${group.name}: nema budžeta za ${add} novih vojnika`);
      return;
    }
    salaryLeft -= count * SOLDIER_SALARY.active;
    actions.push({ kind: 'staff', groupId: group.id, personnel: clampPersonnel(group.personnel + count), reason: `${group.name}: +${count} vojnika (plata +${count * SOLDIER_SALARY.active}/potez)` });
  });
  return planNewUnits(army, params, salaryLeft, { actions, skipped });
}

// Rod iz plana sastava (army.forceUnits, REQ-SW-498) cije kljucno naoruzanje je stiglo u Rezervu; { unitType, capacity }.
function plannedType(queue, reserve) {
  for (const unitType of queue) {
    if (unitType === 'infantry') return { unitType, capacity: Infinity };
    const key = HEAVY_UNIT_TYPES.find((entry) => entry.unitType === unitType)?.category;
    const perHundred = key ? STAFFING_TABLE[unitType][key] : 0;
    const capacity = perHundred > 0 ? Math.floor(((reserve[key] ?? 0) * 100) / perHundred) : 0;
    if (capacity >= PERSONNEL_LIMITS.min) return { unitType, capacity };
  }
  return null;
}

// Nove jedinice od pusaka u Rezervi: prvo rodovi iz plana sastava, pa tesko naoruzanje koje ceka vojnike;
// pjesadija samo kada je u planu ili plana nema (puske za RV i PVO ne postaju pjesadija).
function planNewUnits(army, params, salaryStart, result) {
  if (army.reformHold) {
    result.skipped.push('Nova jedinica: vojska se reformiše, prvo se popunjavaju postojeće jedinice');
    return result;
  }
  let salaryLeft = salaryStart;
  const reserve = { ...army.reserveCounts };
  let rifles = reserve.small_arms ?? 0;
  const queue = [...(army.forceUnits ?? [])];
  const unitsOfType = new Map();
  activeUnits(army).forEach((group) => unitsOfType.set(group.unitType, (unitsOfType.get(group.unitType) ?? 0) + 1));
  // Potreba se dijeli brojem vec postojecih jedinica tipa, pa vojska dobija mjesavinu tipova.
  const score = (entry) => entry.soldiers / (1 + (unitsOfType.get(entry.unitType) ?? 0));
  for (let index = 0; index < MAX_NEW_UNITS && rifles >= params.newUnitMinRifles; index += 1) {
    const planned = plannedType(queue, reserve);
    const need = planned ? null : resolveReserveSoldierNeeds(reserve)
      .filter((entry) => entry.soldiers >= PERSONNEL_LIMITS.min && (!AIR_UNIT_TYPES.includes(entry.unitType) || canFormAirBranch(army.branchPoints))).sort((left, right) => score(right) - score(left))[0];
    // Puske cekaju tesko naoruzanje planiranih rodova; samo visak preko njihovih vojnika postaje pjesadija (REQ-SW-515).
    const surplus = rifles - queue.reduce((sum, type) => sum + resolveDefaultPersonnel(type, army.formationScale), 0);
    const waiting = !planned && !need && army.forceUnits?.length && !queue.includes('infantry');
    if (waiting && surplus < params.newUnitMinRifles) {
      if (!result.actions.some((action) => action.kind === 'newUnit')) {
        result.skipped.push(`Nova jedinica: ${rifles} pušaka u Rezervi čeka teško naoružanje za ${queue.map(resolveUnitTypeLabel).join(', ')}`);
      }
      break;
    }
    const unitType = planned?.unitType ?? need?.unitType ?? 'infantry';
    const rifleLimit = waiting ? surplus : rifles;
    const personnel = Math.min(resolveDefaultPersonnel(unitType, army.formationScale), rifleLimit, planned?.capacity ?? Infinity, Math.floor(salaryLeft / SOLDIER_SALARY.active));
    if (personnel < PERSONNEL_LIMITS.min) {
      result.skipped.push('Nova jedinica: nema budžeta za plate');
      break;
    }
    const typeLabel = resolveUnitTypeLabel(unitType);
    const label = typeLabel === typeLabel.toUpperCase() ? typeLabel : typeLabel.toLowerCase();
    const why = planned ? ', po sastavu vojske' : need ? `, za ${need.category} u Rezervi` : '';
    const eliteLevel = resolveNewUnitRank(army, unitType, result.actions.filter((action) => action.kind === 'newUnit'));
    result.actions.push({ kind: 'newUnit', unitType, personnel, eliteLevel, reason: `Nova ${label} jedinica (rang: ${resolveEliteLabel(eliteLevel).toLowerCase()}): ${personnel} vojnika od ${rifles} pušaka u Rezervi${why}` });
    rifles -= personnel;
    salaryLeft -= personnel * SOLDIER_SALARY.active;
    // Naoruzanje dodijeljeno ovoj jedinici ne trazi jos jednu jedinicu u istom potezu.
    WEAPON_CATEGORY_ORDER.forEach((category) => {
      reserve[category] = Math.max(0, (reserve[category] ?? 0) - Math.ceil(((STAFFING_TABLE[unitType]?.[category] ?? 0) * personnel) / 100));
    });
    if (planned) queue.splice(queue.indexOf(unitType), 1);
    unitsOfType.set(unitType, (unitsOfType.get(unitType) ?? 0) + 1);
  }
  if ((army.forceRifles ?? 0) > 0 && rifles < params.newUnitMinRifles && !result.actions.some((action) => action.kind === 'newUnit')) {
    const pending = army.pendingByCategory?.small_arms ?? 0;
    result.skipped.push(`Nova jedinica: u Rezervi ${rifles} pušaka (treba bar ${params.newUnitMinRifles}), u ugovorima ${pending}; vojska čeka puške za ${army.forceRifles} vojnika`);
  }
  return result;
}

export { activeUnits, planRecruit, planRefill, refillUnits };
