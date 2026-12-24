import { INDUSTRY_FACTOR_BOUNDS, PRICE_DEFAULTS } from '../../companies/companyConstants.js';
import { GOAL_KEYS, NAMING_STYLES } from '../../companies/companyProfiles.js';
import { validateStatsWithinCategory } from '../../companies/productDesignPolicy.js';
import { validationError } from '../warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from '../simulationWarValidation.js';

// Validacija GM izmena kompanije i globalne politike (REQ-SW-173, REQ-SW-175).
function parseText(value, label, { min = 1, max = 60 } = {}) {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (text.length < min || text.length > max) throw validationError(`${label} mora imati ${min}-${max} karaktera.`, 'invalid_text');
  return text;
}

function parseNumber(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) throw validationError(`${label} mora biti između ${min} i ${max}.`, 'invalid_number');
  return number;
}

function parseIdentity(payload) {
  const body = ensureObjectPayload(payload);
  const result = {};
  if (body.name !== undefined) result.name = parseText(body.name, 'Naziv kompanije', { min: 2, max: 40 });
  if (body.style !== undefined) {
    if (!NAMING_STYLES[body.style]) throw validationError('Nepoznat stil oznaka.', 'invalid_style');
    result.style = body.style;
  }
  return result;
}

// Tezine ciljeva (REQ-SW-170): svaki cilj je broj 0..1; zbir mora biti veci od nule, normalizuje se u servisu.
function parseGoals(payload) {
  const body = ensureObjectPayload(payload);
  const source = body.goals && typeof body.goals === 'object' ? body.goals : null;
  if (!source) throw validationError('Težine ciljeva su obavezne.', 'invalid_goals');
  const goals = {};
  for (const key of GOAL_KEYS) {
    const value = Number(source[key] ?? 0);
    if (!Number.isFinite(value) || value < 0 || value > 1) throw validationError(`Težina cilja ${key} mora biti između 0 i 1.`, 'invalid_goals');
    goals[key] = value;
  }
  if (Object.values(goals).every((value) => value === 0)) throw validationError('Bar jedan cilj mora imati težinu veću od nule.', 'invalid_goals');
  return goals;
}

// GM menja samo vrednost parametra; granice su logicke granice iz kataloga (REQ-SW-170).
function parseParameterChange(payload, definition) {
  const body = ensureObjectPayload(payload);
  if (!definition) throw validationError('Nepoznat parametar agenta.', 'invalid_parameter');
  const value = parseNumber(body.value, definition.label, definition.min, definition.max);
  return {
    value,
    expectedVersion: body.expectedVersion === undefined || body.expectedVersion === null ? null : Number(body.expectedVersion),
    reason: String(body.reason ?? 'GM korekcija').slice(0, 200) || 'GM korekcija'
  };
}

function parseCashIntervention(payload) {
  const body = ensureObjectPayload(payload);
  const amount = parseNumber(body.amount, 'Iznos intervencije', -1e12, 1e12);
  if (amount === 0) throw validationError('Iznos intervencije ne smije biti nula.', 'invalid_number');
  return { amount, note: String(body.note ?? '').slice(0, 200) };
}

function parseStockAdjustment(payload) {
  const body = ensureObjectPayload(payload);
  const delta = Number(body.delta);
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10000) throw validationError('Korekcija zalihe mora biti cijeli broj različit od nule.', 'invalid_number');
  return { productId: parsePositiveInteger(body.productId, 'Proizvod'), delta };
}

function parseProductDraft(payload) {
  const body = ensureObjectPayload(payload);
  const draft = {
    name: parseText(body.name, 'Naziv proizvoda', { min: 2, max: 60 }),
    category: String(body.category ?? ''),
    attack: Number(body.attack), defense: Number(body.defense), health: Number(body.health),
    quantity: body.quantity === undefined || body.quantity === '' ? 0 : Number(body.quantity)
  };
  const statsError = validateStatsWithinCategory(draft.category, draft);
  if (statsError) throw validationError(statsError, 'invalid_stats');
  if (!Number.isInteger(draft.quantity) || draft.quantity < 0 || draft.quantity > 10000) throw validationError('Početna količina mora biti cijeli broj 0-10000.', 'invalid_number');
  return draft;
}

function parseMarketPolicy(payload, current) {
  const body = ensureObjectPayload(payload);
  const read = (key, label, min, max) => (body[key] === undefined ? current[key] : parseNumber(body[key], label, min, max));
  return {
    industryFactor: read('industryFactor', 'Veličina industrije', INDUSTRY_FACTOR_BOUNDS.min, INDUSTRY_FACTOR_BOUNDS.max),
    marketLimit: read('marketLimit', 'Tržišna korekcija', 0.05, 0.15),
    contractLimit: read('contractLimit', 'Ugovorni uslovi', 0.05, 0.1),
    totalFloor: read('totalFloor', 'Donja granica cijene', PRICE_DEFAULTS.hardFloor, -0.05),
    totalCeiling: read('totalCeiling', 'Gornja granica cijene', 0.05, PRICE_DEFAULTS.hardCeiling),
    stepLimit: read('stepLimit', 'Pomak po potezu', 0.01, 0.03),
    penaltyRate: read('penaltyRate', 'Stopa penala', 0, 0.05),
    penaltyCap: read('penaltyCap', 'Najveći penal', 0, 0.2),
    creditEnabled: body.creditEnabled === undefined ? current.creditEnabled : Boolean(body.creditEnabled),
    learningEnabled: body.learningEnabled === undefined ? current.learningEnabled : Boolean(body.learningEnabled)
  };
}

export { parseCashIntervention, parseGoals, parseIdentity, parseMarketPolicy, parseParameterChange, parseProductDraft, parseStockAdjustment };
