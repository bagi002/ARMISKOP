import { WEAPON_CATEGORY_ORDER } from '../weapons/unitFormationPolicy.js';
import { activeUnits } from './generalLogisticsPlanner.js';
import { HEAVY_UNIT_TYPES, sumReserveSoldierNeeds } from './generalReserveNeeds.js';

const MAX_TENDER_QUANTITY = 5000;

// Modernizacija i kupovina (REQ-SW-397). army.offers: { kategorija: { productId, name, price, points, maxQuantity } }
// (najvise poena po cijeni); army.stacks[].quote: { unitCost, pointsGain } ili null kada je nivo 3.
function pricePerPoint(offer) {
  return offer && offer.points > 0 ? offer.price / offer.points : null;
}

function planModernize(army, params) {
  let budget = Math.max(0, army.spendable) * params.budgetSharePercent / 100;
  const candidates = army.stacks.map((stack) => {
    const offerPpp = pricePerPoint(army.offers[stack.category]);
    if (!stack.quote || stack.quote.pointsGain <= 0 || offerPpp === null || stack.inTransit) return null;
    const ppp = stack.quote.unitCost / stack.quote.pointsGain;
    return ppp <= params.priceFactor * offerPpp ? { stack, ppp, ratio: ppp / offerPpp } : null;
  }).filter(Boolean).sort((left, right) => left.ratio - right.ratio);
  const actions = [];
  const skipped = [];
  let unaffordable = 0;
  for (const { stack, ratio } of candidates) {
    const quantity = Math.min(stack.quantity, Math.floor(budget / stack.quote.unitCost));
    if (quantity <= 0) {
      unaffordable += 1;
      continue;
    }
    const cost = quantity * stack.quote.unitCost;
    budget -= cost;
    actions.push({
      stackId: stack.id, quantity, cost, name: stack.name, level: stack.modernizationLevel,
      reason: `${stack.name} x${quantity}: cijena po poenu ${Math.round(ratio * 100)}% novog`
    });
  }
  if (unaffordable > 0) skipped.push(`${unaffordable} isplativih modernizacija ceka budzet (raspolozivo ${Math.round(Math.max(0, army.spendable))})`);
  return { actions, skipped };
}

// Potreba po kategoriji: manjak formacijske tablice aktivnih jedinica; puske dobijaju i vojnike koje trazi tesko
// naoruzanje iz Rezerve (nove jedinice, REQ-SW-397), a nove jedinice po sastavu vojske (army.forceWeapons,
// REQ-SW-463, REQ-SW-498) traze naoruzanje svog roda.
function resolveFormationNeeds(army) {
  const needs = Object.fromEntries(WEAPON_CATEGORY_ORDER.map((category) => [category, 0]));
  activeUnits(army).forEach((group) => {
    if (!group.capacity) return;
    WEAPON_CATEGORY_ORDER.forEach((category) => {
      needs[category] += Math.max(0, (group.capacity[category] ?? 0) - (group.counts[category] ?? 0));
    });
  });
  needs.small_arms += sumReserveSoldierNeeds(army.reserveCounts);
  if (army.forceWeapons) WEAPON_CATEGORY_ORDER.forEach((category) => { needs[category] += army.forceWeapons[category] ?? 0; });
  else needs.small_arms += army.forceRifles ?? 0;
  return needs;
}

// Potreba umanjena za Rezervu i neisporucene ugovore.
function resolveFormationGaps(army, { includePending = true } = {}) {
  const gaps = resolveFormationNeeds(army);
  WEAPON_CATEGORY_ORDER.forEach((category) => {
    const pending = includePending ? army.pendingByCategory[category] ?? 0 : 0;
    gaps[category] = Math.max(0, gaps[category] - (army.reserveCounts[category] ?? 0) - pending);
    // Limit KF po tipu (REQ-SW-756): manjak iznad dozvoljenog se ne kupuje i ne ulazi u budzet.
    if (army.weaponRoom) gaps[category] = Math.min(gaps[category], army.weaponRoom[category] ?? Infinity);
  });
  return gaps;
}

// Otkaz ugovora cije serije kasne bar lateTurns poteza (REQ-SW-449); otkazana kolicina se kupuje sledeceg poteza.
function planCancelLate(army, params) {
  if (!params.cancelLate) return [];
  return (army.lateContracts ?? []).filter((contract) => contract.lateTurns >= params.lateTurns).map((contract) => ({
    kind: 'cancel', contractId: contract.contractId, name: contract.name,
    reason: `Otkaz ugovora ${contract.name} (${contract.category}): serija kasni ${contract.lateTurns} poteza`
  }));
}

// Tender (REQ-SW-448, REQ-SW-504) samo kada market nema nijednu ponudu kategorije; jedan otvoren tender po
// kategoriji. General odmah bira ponudu tendera pri izvrsenju.
function planTender(army, params, category, rest, budget) {
  if (!params.useTenders || rest < params.tenderMinQuantity || budget <= 0) return null;
  if ((army.openTenderCategories ?? []).includes(category)) return null;
  const quantity = Math.min(rest, params.maxQuantityPerOrder, MAX_TENDER_QUANTITY);
  return {
    kind: 'tender', category, quantity, deadlineInTurns: params.tenderDeadlineTurns, name: `Tender ${category}`,
    reason: `Tender ${category} x${quantity} (na marketu nema ponude za manjak ${rest}), rok ${params.tenderDeadlineTurns} poteza`
  };
}

// Kljucno naoruzanje planiranih rodova (army.forceUnits, REQ-SW-498) kupuje se prvo, inace ga puske i oklop
// uvijek pretekne u budzetu i RV/PVO nikad ne nastanu.
function resolveBuyOrder(army) {
  const first = (army.forceUnits ?? []).map((unitType) => HEAVY_UNIT_TYPES.find((entry) => entry.unitType === unitType)?.category)
    .filter(Boolean);
  return [...new Set([...first, ...WEAPON_CATEGORY_ORDER])];
}

// Nepokrivena potreba puska za regrutaciju koja ceka (vojnici tezeg naoruzanja u Rezervi, nove jedinice po sastavu)
// poslije puska u Rezervi i neisporucenih ugovora (REQ-SW-740).
function resolveRecruitRifleGap(army) {
  const need = sumReserveSoldierNeeds(army.reserveCounts)
    + (army.forceWeapons ? army.forceWeapons.small_arms ?? 0 : army.forceRifles ?? 0);
  return Math.max(0, need - (army.reserveCounts?.small_arms ?? 0) - (army.pendingByCategory?.small_arms ?? 0));
}

function candidateList(offer) {
  return [offer, ...(offer.alternatives ?? [])];
}

function pushBuy(buys, category, candidate, quantity, gap, reason) {
  buys.push({
    kind: 'buy',
    category,
    productId: candidate.productId,
    quantity,
    estimate: quantity * candidate.price,
    name: candidate.name,
    offer: candidate,
    reason: reason ?? `${candidate.name} x${quantity} za manjak ${gap} (${category})`
  });
}

// Manjak kategorije se pokriva redom ponuda (najbolja, pa alternative, REQ-SW-515): jedna ponuda cesto daje samo
// nekoliko komada po ugovoru. Svaka radnja nosi svoju ponudu i neiskoristene alternative za slucaj odbijanja.
// Ako nijedan komad ne staje u budzet, drugi prolaz bira najjeftinije ponude (REQ-SW-721).
function planCategoryBuys(category, offer, gap, params, budget) {
  const candidates = candidateList(offer);
  const buys = [];
  let rest = gap;
  let left = budget;
  const take = (list, reasonFor) => {
    for (const candidate of list) {
      if (rest <= 0 || left <= 0) break;
      const quantity = Math.min(
        rest, candidate.maxQuantity ?? rest, params.maxQuantityPerOrder, Math.floor(left / candidate.price)
      );
      if (quantity <= 0) continue;
      rest -= quantity;
      left -= quantity * candidate.price;
      pushBuy(buys, category, candidate, quantity, gap, reasonFor?.(candidate, quantity));
    }
  };
  take(candidates);
  if (!buys.length && gap > 0 && left > 0) {
    const byPrice = [...candidates].sort((leftOffer, rightOffer) => leftOffer.price - rightOffer.price);
    take(byPrice, (candidate, quantity) => (
      `${candidate.name} x${quantity}: jeftinija zamjena jer skuplje ne staje u budzet (manjak ${gap}, ${category})`
    ));
  }
  const used = new Set(buys.map((buy) => buy.productId));
  const spare = candidates.filter((candidate) => !used.has(candidate.productId))
    .map(({ alternatives: _alternatives, ...entry }) => entry);
  buys.forEach((buy) => { buy.offer = { ...buy.offer, alternatives: spare }; });
  const cheapest = [...candidates].sort((leftOffer, rightOffer) => leftOffer.price - rightOffer.price)[0] ?? null;
  return { buys, spent: budget - left, cheapest, unaffordable: buys.length === 0 && Boolean(cheapest) };
}

// Tender za rod bez ponude (army.forceTenders, REQ-SW-515): naoruzanje jedne jedinice, bez praga kolicine.
function planForceTender(params, entry, budget) {
  if (!params.useTenders || budget <= 0) return null;
  return {
    kind: 'tender', category: entry.category, quantity: entry.quantity, deadlineInTurns: params.tenderDeadlineTurns, name: `Tender ${entry.category}`,
    reason: `Tender ${entry.category} x${entry.quantity}: na marketu nema ponude, a vojsci treba rod ${entry.unitType}`
  };
}

function planBuy(army, params) {
  let budget = Math.max(0, army.spendable) * params.budgetSharePercent / 100;
  const gaps = resolveFormationGaps(army);
  const actions = planCancelLate(army, params);
  const skipped = [];
  const tendered = new Set();
  // Puske za regrutaciju koja ceka kupuju se prije skupog roda, ali samo do nepokrivene potrebe (REQ-SW-740);
  // ostatak puska i budzeta ide redovnim redom (stednja REQ-SW-721 ostaje).
  const rifleLimit = Math.min(gaps.small_arms, resolveRecruitRifleGap(army));
  if (rifleLimit > 0 && army.offers.small_arms) {
    const { buys, spent } = planCategoryBuys('small_arms', army.offers.small_arms, rifleLimit, params, budget);
    budget -= spent;
    actions.push(...buys);
    gaps.small_arms -= buys.reduce((sum, buy) => sum + buy.quantity, 0);
  } else if (rifleLimit > 0) {
    // Nema ponude puska: tender za nepokrivenu potrebu ide prije stednje za skupi rod (REQ-SW-740).
    const tender = planTender(army, params, 'small_arms', rifleLimit, budget);
    if (tender) {
      actions.push(tender);
      tendered.add('small_arms');
    }
  }
  for (const category of resolveBuyOrder(army)) {
    if (gaps[category] <= 0 || tendered.has(category)) continue;
    const offer = army.offers[category];
    if (offer) {
      const { buys, spent, cheapest, unaffordable } = planCategoryBuys(
        category, offer, gaps[category], params, budget
      );
      budget -= spent;
      actions.push(...buys);
      if (unaffordable && cheapest) {
        // Stedi za najjeftiniji komad: ne trosi taj dio na kasnije (jeftinije) kategorije (REQ-SW-721).
        const reserve = Math.min(budget, cheapest.price);
        budget -= reserve;
        skipped.push(
          `${cheapest.name}: stedi ${Math.round(reserve)} / ${Math.round(cheapest.price)} `
          + `(manjak ${gaps[category]}, ${category})`
        );
      } else if (!buys.length) {
        skipped.push(`${offer.name}: nema budzeta (manjak ${gaps[category]})`);
      }
      continue;
    }
    const tender = planTender(army, params, category, gaps[category], budget);
    if (tender) {
      actions.push(tender);
      tendered.add(category);
    } else {
      const open = (army.openTenderCategories ?? []).includes(category);
      skipped.push(`${category}: nema ponude na marketu${open ? ', tender je vec otvoren' : ''}`);
    }
  }
  (army.forceTenders ?? []).filter((entry) => !tendered.has(entry.category)).forEach((entry) => {
    const tender = planForceTender(params, entry, budget);
    if (tender) actions.push(tender);
  });
  return { actions, skipped };
}

export { planBuy, planModernize, pricePerPoint, resolveFormationGaps, resolveFormationNeeds };
