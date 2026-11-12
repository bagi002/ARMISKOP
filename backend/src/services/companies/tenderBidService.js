import { meetsTenderCriteria, resolveDevelopmentBid, scoreTenderBids } from '../../companies/tenderBidPolicy.js';
import { buildContractOffer } from './procurementOfferService.js';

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
    const reason = offer.status !== 'offered' ? (offer.reason ?? offer.message ?? 'odbija ponudu') : 'ne stize da isporuci do trazenog roka';
    return [{ ...base, kind: 'product', status: 'declined', reason: `${product.name}: ${reason}` }];
  }
  // Sve varijante jednog modela dele jedan pregovor, kao direktna ponuda.
  const negotiation = { productId: product.id, discount: offer.discount, variants, message: offer.message, source: offer.source, desired };
  return variants.map((variant) => toVariantBid(base, variant, offer, negotiation));
}

function hasCategoryPresence(context, company, category) {
  const lines = context.lines.some((line) => line.companyId === company.id && line.category === category && line.state !== 'sold');
  const project = context.projects.some((entry) => entry.companyId === company.id && entry.category === category && entry.status === 'active');
  return lines || project;
}

function buildDevelopmentBid(context, company, tender) {
  if (company.status === 'crisis') return { companyId: company.id, kind: 'development', status: 'declined', reason: 'firma je u krizi i ne ulazi u novu kategoriju' };
  const competencies = context.competencies.filter((entry) => entry.companyId === company.id);
  const result = resolveDevelopmentBid({ tender, competencies, cash: company.cash, turn: context.timeline.turn });
  if (!result.ok) return { companyId: company.id, kind: 'development', status: 'declined', reason: result.reason };
  return { companyId: company.id, status: 'offered', reason: 'razvoj modela i nove linije za ovaj tender', ...result.bid };
}

async function buildCompanyBids(context, company, buyer, tender) {
  const products = candidateProducts(context, company, tender);
  const bids = [];
  for (const product of products) bids.push(...await buildProductBids(context, company, product, buyer, tender));
  if (bids.some((bid) => bid.status === 'offered')) return bids;
  if (!hasCategoryPresence(context, company, tender.category)) return [buildDevelopmentBid(context, company, tender)];
  if (bids.length > 0) return bids;
  return [{ companyId: company.id, kind: 'product', status: 'declined', reason: 'nema model koji ispunjava kriterijume tendera' }];
}

async function collectTenderBids(context, buyer, tender) {
  const bids = [];
  for (const company of context.companies.filter((entry) => !INACTIVE_COMPANY_STATUSES.has(entry.status))) {
    bids.push(...await buildCompanyBids(context, company, buyer, tender));
  }
  return scoreTenderBids(bids, context.timeline.turn, tender.quantity);
}

export { collectTenderBids };
