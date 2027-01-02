import { MAX_PARALLEL_PROJECTS, TECH } from '../../companies/companyConstants.js';
import { resolveDevelopmentBid, resolveSpecialModelBid } from '../../companies/developmentBidPolicy.js';
import { meetsTenderCriteria } from '../../companies/specialModelPolicy.js';
import { scoreTenderBids } from '../../companies/tenderBidPolicy.js';
import { listCategoryLines, resolveCompanyFreeTimeline } from './companyCapacityView.js';
import { buildContractOffer } from './procurementOfferService.js';
import { loadWeaponDevelopmentCostFactor } from '../developmentCompany/developmentStatePerks.js';

// Ponude kompanija na tender (REQ-SW-288, REQ-SW-300): za svaki model u ponudi firma daje iste varijante kao na
// direktan zahtev za ponudu (i za manju kolicinu); rok tendera je obavezan uslov.
const INACTIVE_COMPANY_STATUSES = new Set(['bankrupt', 'dissolved']);

function candidateProducts(context, company, tender) {
  return context.productViews
    .filter((product) => product.companyId === company.id && product.category === tender.category && product.available)
    .filter((product) => meetsTenderCriteria(product, tender))
    .sort((left, right) => left.price - right.price);
}

function toVariantBid(base, variant, offer, negotiation) {
  return {
    ...base, kind: 'product', status: 'offered', variantId: variant.id, quantity: variant.quantity,
    unitPrice: Number((variant.totalValue / variant.quantity).toFixed(2)), totalValue: variant.totalValue,
    advanceAmount: Number(variant.payNow ?? variant.payments?.[0]?.amount ?? 0), advanceShare: Number(variant.advanceShare ?? 0),
    firstDeliveryTurn: variant.firstDeliveryTurn, lastDeliveryTurn: variant.lastDeliveryTurn,
    reason: offer.message ?? '', details: { variantLabel: variant.label ?? '' }, negotiation
  };
}

async function buildProductBids(context, company, product, buyer, tender) {
  const desired = tender.deadlineTurn ? { deliveryByTurn: tender.deadlineTurn } : {};
  const offer = await buildContractOffer({ context, company, product, buyer, quantity: tender.quantity, desired });
  const base = { companyId: company.id, productId: product.id, attack: product.attack, defense: product.defense, health: product.health };
  const variants = offer.status === 'offered'
    ? (offer.variants ?? []).filter((variant) => variant.quantity > 0 && (!tender.deadlineTurn || variant.lastDeliveryTurn <= tender.deadlineTurn))
    : [];
  if (variants.length === 0) {
    const reason = offer.status !== 'offered' ? (offer.reason ?? offer.message ?? 'odbija ponudu') : 'ne stiže da isporuči do traženog roka';
    return [{ ...base, kind: 'product', status: 'declined', reason: `${product.name}: ${reason}` }];
  }
  // Sve varijante jednog modela dele jedan pregovor, kao direktna ponuda.
  const negotiation = { productId: product.id, discount: offer.discount, variants, message: offer.message, source: offer.source, desired };
  return variants.map((variant) => toVariantBid(base, variant, offer, negotiation));
}

function declineBid(company, kind, reason) {
  return { companyId: company.id, kind, status: 'declined', reason };
}

function toDevelopmentBid(company, result, reason) {
  return result.ok ? { companyId: company.id, status: 'offered', reason, ...result.bid } : declineBid(company, 'development', result.reason);
}

function listActiveProjects(context, company) {
  return context.projects.filter((entry) => entry.companyId === company.id && entry.status === 'active');
}

// Firma sa linijama, a bez modela po uslovima, nudi poseban model (REQ-SW-1485).
function buildSpecialModelBid(context, company, tender, costFactor) {
  if (company.status === 'crisis') return declineBid(company, 'development', 'firma je u krizi i ne razvija poseban model');
  if (listActiveProjects(context, company).length >= MAX_PARALLEL_PROJECTS) {
    return declineBid(company, 'development', 'nema odgovarajući model, a razvojni timovi su zauzeti drugim projektima');
  }
  const competency = context.competencies.find((entry) => entry.companyId === company.id && entry.category === tender.category);
  const result = resolveSpecialModelBid({
    tender, techLevel: Math.max(TECH.entryFloor, Number(competency?.techLevel ?? 0)), cash: company.cash, turn: context.timeline.turn,
    freeTimeline: resolveCompanyFreeTimeline(context, company.id, tender.category), costFactor
  });
  return toDevelopmentBid(company, result, 'razvoj posebnog modela po uslovima tendera');
}

function buildEntryBid(context, company, tender, costFactor) {
  if (company.status === 'crisis') return declineBid(company, 'development', 'firma je u krizi i ne ulazi u novu kategoriju');
  if (listActiveProjects(context, company).some((entry) => entry.category === tender.category)) {
    return declineBid(company, 'development', 'firma tek razvija prvi model ove kategorije');
  }
  const competencies = context.competencies.filter((entry) => entry.companyId === company.id);
  const result = resolveDevelopmentBid({ tender, competencies, cash: company.cash, turn: context.timeline.turn, costFactor });
  return toDevelopmentBid(company, result, 'razvoj modela i nove linije za ovaj tender');
}

async function buildCompanyBids(context, company, buyer, tender, costFactor) {
  const products = candidateProducts(context, company, tender);
  const bids = [];
  for (const product of products) bids.push(...await buildProductBids(context, company, product, buyer, tender));
  if (bids.some((bid) => bid.status === 'offered')) return bids;
  if (listCategoryLines(context, company.id, tender.category).length === 0) return [buildEntryBid(context, company, tender, costFactor)];
  return bids.length > 0 ? bids : [buildSpecialModelBid(context, company, tender, costFactor)];
}

async function collectTenderBids(context, buyer, tender) {
  const bids = [];
  const costFactor = await loadWeaponDevelopmentCostFactor(context.simulationId, buyer.id);
  for (const company of context.companies.filter((entry) => !INACTIVE_COMPANY_STATUSES.has(entry.status))) {
    bids.push(...await buildCompanyBids(context, company, buyer, tender, costFactor));
  }
  return scoreTenderBids(bids, context.timeline.turn, tender.quantity);
}

export { INACTIVE_COMPANY_STATUSES, collectTenderBids };
