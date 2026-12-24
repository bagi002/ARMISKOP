import { all } from '../../config/database.js';
import { findParameterDefinition } from '../../companies/agentParameterCatalog.js';
import { GOAL_KEYS, GOAL_LABELS, normalizeGoalWeights } from '../../companies/companyProfiles.js';
import { resolveLevelFromStats } from '../../companies/productDesignPolicy.js';
import { resolveUnitCost } from '../../companies/productCostPolicy.js';
import { findCompany, recordLedger, updateCompany } from '../../repositories/simulationCompanyRepository.js';
import { adjustFreeStock, insertLot } from '../../repositories/simulationCompanyInventoryRepository.js';
import { getMarketPolicy, listUsedFamilies, reserveFamily, updateMarketPolicy } from '../../repositories/simulationCompanyMarketRepository.js';
import { insertDecision } from '../../repositories/simulationCompanyMemoryRepository.js';
import { updateParameter } from '../../repositories/simulationCompanyParameterRepository.js';
import { findProduct, insertProduct } from '../../repositories/simulationCompanyProductRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationWarValidation.js';
import { ensureSimulationCompanies } from './companySeedService.js';
import { getCompanyDetail } from './companyReadService.js';
import { loadTimeline } from './marketIntelService.js';
import {
  parseCashIntervention,
  parseGoals,
  parseIdentity,
  parseMarketPolicy,
  parseParameterChange,
  parseProductDraft,
  parseStockAdjustment
} from './companyValidation.js';

// GM izmene kompanije (REQ-SW-170, REQ-SW-173): svaka je evidentirana intervencija, bez prodaje i prihoda.
async function loadCompany(simulationIdValue, companyIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  await ensureSimulationCompanies(simulationId);
  const company = await findCompany(simulationId, parsePositiveInteger(companyIdValue, 'ID kompanije'));
  if (!company) throw notFoundError('Kompanija nije pronađena.', 'company_not_found');
  return { simulationId, company, timeline: await loadTimeline(simulationId) };
}

function describeGoals(goals) {
  return GOAL_KEYS.map((key) => `${GOAL_LABELS[key]} ${Math.round(goals[key] * 100)}%`).join(', ');
}

async function logGm(simulationId, company, turn, actionType, payload, reason) {
  await insertDecision({ simulationId, companyId: company.id, turn, source: 'gm', actionType, payload, reason, status: 'applied' });
}

async function editCompany(simulationIdValue, companyIdValue, action, payload) {
  const { simulationId, company, timeline } = await loadCompany(simulationIdValue, companyIdValue);
  const turn = timeline.turn;

  await withTransaction(async () => {
    if (action === 'identity') {
      const identity = parseIdentity(payload);
      if (identity.name) {
        const [duplicate] = await all('SELECT id FROM simulation_companies WHERE simulation_id = ? AND lower(name) = lower(?) AND id != ?;', [simulationId, identity.name, company.id]);
        if (duplicate) throw conflictError('Kompanija sa tim nazivom već postoji.', 'company_name_taken');
      }
      await updateCompany(company.id, identity);
      await logGm(simulationId, company, turn, 'GM_IDENTITY', identity, 'GM izmjena identiteta');
    } else if (action === 'goals') {
      const goals = normalizeGoalWeights(parseGoals(payload));
      await updateCompany(company.id, { goals });
      await logGm(simulationId, company, turn, 'GM_GOALS', { before: company.goals, goals }, `GM težine ciljeva: ${describeGoals(goals)}`);
    } else if (action === 'cash') {
      const { amount, note } = parseCashIntervention(payload);
      if (company.cash + amount < 0) throw validationError('Isplata ne može oboriti račun ispod nule.', 'insufficient_cash');
      await recordLedger({ simulationId, companyId: company.id, turn, entryType: 'gm_adjustment', amount, note: note || 'GM intervencija' });
      await logGm(simulationId, company, turn, 'GM_CASH', { amount }, note || 'GM intervencija novca');
    } else if (action === 'stock') {
      const { productId, delta } = parseStockAdjustment(payload);
      const product = await findProduct(simulationId, productId);
      if (!product || product.companyId !== company.id) throw notFoundError('Proizvod ne pripada ovoj kompaniji.', 'product_not_found');
      await adjustFreeStock({ simulationId, companyId: company.id, productId, delta, unitCost: resolveUnitCost(product), date: timeline.date, turn });
      await logGm(simulationId, company, turn, 'GM_STOCK', { productId, delta }, 'GM korekcija slobodne zalihe (nije prodaja)');
    } else {
      throw validationError('Nepoznata izmjena kompanije.', 'invalid_action');
    }
  });
  return getCompanyDetail(simulationId, company.id);
}

async function editAgentParameter(simulationIdValue, companyIdValue, key, payload) {
  const { simulationId, company, timeline } = await loadCompany(simulationIdValue, companyIdValue);
  const change = parseParameterChange(payload, findParameterDefinition(key));
  try {
    await updateParameter(company.id, key, { ...change, source: 'gm', turn: timeline.turn });
  } catch (error) {
    if (error.code === 'parameter_version_conflict') throw conflictError(error.message, error.code);
    throw validationError(error.message, 'invalid_parameter');
  }
  return getCompanyDetail(simulationId, company.id);
}

// Rucno dodavanje proizvoda (REQ-016): cena iz statistika, kompanija mora imati liniju u kategoriji.
async function createCompanyProduct(simulationIdValue, companyIdValue, payload) {
  const { simulationId, company, timeline } = await loadCompany(simulationIdValue, companyIdValue);
  const draft = parseProductDraft(payload);
  const [line] = await all("SELECT id FROM simulation_company_lines WHERE company_id = ? AND category = ? AND state != 'sold' LIMIT 1;", [company.id, draft.category]);
  if (!line) throw validationError('Kompanija nema proizvodnu liniju u ovoj kategoriji.', 'no_line_in_category');
  if ((await listUsedFamilies(simulationId)).some((entry) => entry.family.toLowerCase() === draft.name.toLowerCase())) {
    throw conflictError('Proizvod sa tim nazivom već postoji.', 'product_name_taken');
  }

  await withTransaction(async () => {
    await reserveFamily({ simulationId, family: draft.name, category: draft.category, companyId: company.id, style: company.style, turn: timeline.turn });
    const productId = await insertProduct({
      simulationId, companyId: company.id, family: draft.name, name: draft.name, category: draft.category, attack: draft.attack, defense: draft.defense,
      health: draft.health, level: resolveLevelFromStats(draft.category, draft), phase: 'growth', productionStatus: 'regular', forecast: 1,
      trialUnits: 2, launchedTurn: timeline.turn, isManual: true
    });
    if (draft.quantity > 0) {
      await insertLot({ simulationId, companyId: company.id, productId, quantity: draft.quantity, unitCost: resolveUnitCost(draft), date: timeline.date, turn: timeline.turn, source: 'gm' });
    }
    await logGm(simulationId, company, timeline.turn, 'GM_PRODUCT', { productId, quantity: draft.quantity }, `GM dodao proizvod ${draft.name}`);
  });
  return getCompanyDetail(simulationId, company.id);
}

async function getSimulationMarketPolicy(simulationIdValue) {
  return getMarketPolicy(parsePositiveInteger(simulationIdValue, 'ID simulacije'));
}

async function editSimulationMarketPolicy(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const current = await getMarketPolicy(simulationId);
  return updateMarketPolicy(simulationId, parseMarketPolicy(payload, current));
}

export { createCompanyProduct, editAgentParameter, editCompany, editSimulationMarketPolicy, getSimulationMarketPolicy };
