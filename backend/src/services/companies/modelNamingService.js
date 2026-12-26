import { resolveCatalogYear, resolveHeadStart } from '../../companies/modelEraPolicy.js';
import {
  ROLE_PENALTY_YEARS, listFamilies, pickFamily, resolveDesignYear, resolveNextVersion, resolveVariantName
} from '../../companies/names/nameRegistry.js';
import { listUsedFamilies, reserveFamily } from '../../repositories/simulationCompanyMarketRepository.js';

// Naziv, godina i uloga modela koji firma pocinje da razvija (REQ-SW-1488): odreduju se na pocetku projekta prema
// godini u kojoj ce model izaci. Godina modela se cuva u kalendaru partije.
function resolveModelYears(context, company, category, launchTurn) {
  const year = resolveCatalogYear(context.timeline, launchTurn);
  return { year, maxYear: year + resolveHeadStart(context.competencies, company.id, category), offset: resolveCatalogYear(context.timeline) - context.timeline.year };
}

function toNaming(years, model) {
  return {
    family: model.root, versionIndex: model.versionIndex, name: model.name, role: model.role ?? null,
    modelYear: Math.min(model.year, years.year) - years.offset
  };
}

function resolveBaseYear(company, base, offset) {
  const year = resolveDesignYear(base.category, company.style, base.modelYear ? { ...base, modelYear: base.modelYear + offset } : base);
  return year ?? -Infinity;
}

function familyOptions(company, category, years, base) {
  if (!base) return { maxYear: years.maxYear };
  const minIndex = listFamilies(category, company.style).findIndex((entry) => entry.root === base.family);
  return { maxYear: years.maxYear, minIndex, afterYear: resolveBaseYear(company, base, years.offset), role: base.role, penalty: ROLE_PENALTY_YEARS.successor, generated: false };
}

// Verzije porodice su izasli modeli firme i modeli koje upravo razvija.
function listFamilyVersions(context, company, root) {
  const products = context.products.filter((product) => product.companyId === company.id && product.family === root && product.variant === 'base');
  const planned = context.projects.filter((project) => project.companyId === company.id && project.status === 'active' && project.details?.naming?.family === root)
    .map((project) => project.details.naming);
  return [...products, ...planned];
}

function nameUpgrade(context, company, base, launchTurn) {
  const years = resolveModelYears(context, company, base.category, launchTurn);
  const versions = listFamilyVersions(context, company, base.family);
  const next = resolveNextVersion({ category: base.category, style: company.style, root: base.family, versions: versions.length ? versions : [base], maxYear: years.maxYear, year: years.year });
  return toNaming(years, { root: base.family, role: base.role, ...next });
}

function nameVariant(base, variant) {
  return { family: base.family, versionIndex: base.versionIndex, name: resolveVariantName(base.name, variant), role: base.role ?? null, modelYear: base.modelYear ?? null };
}

async function loadUsedFamilies(simulationId) {
  return new Set((await listUsedFamilies(simulationId)).map((entry) => entry.family));
}

// Postoji li novija porodica kojoj je vrijeme doslo; bez nje firma pravi novu verziju postojece.
function findNewerFamily(context, company, base, launchTurn, used) {
  const years = resolveModelYears(context, company, base.category, launchTurn);
  const family = pickFamily(base.category, company.style, used, familyOptions(company, base.category, years, base));
  return family && toNaming(years, family);
}

async function reserveNaming(context, company, category, naming) {
  await reserveFamily({ simulationId: context.simulationId, family: naming.family, category, companyId: company.id, style: company.style, turn: context.timeline.turn });
  return naming;
}

// Nova porodica bez prethodnika: ulazak u kategoriju ili model za tender, gdje mix trazi odgovarajucu ulogu.
async function nameEntryModel(context, company, { category, launchTurn, mix = null }) {
  const years = resolveModelYears(context, company, category, launchTurn);
  const used = await loadUsedFamilies(context.simulationId);
  const family = pickFamily(category, company.style, used, { ...familyOptions(company, category, years, null), mix, penalty: ROLE_PENALTY_YEARS.successor });
  return reserveNaming(context, company, category, toNaming(years, family));
}

// Naziv modela za projekat; projectType se vraca jer porodica bez novijeg modela postaje nova verzija.
async function nameProjectModel(context, company, { projectType, category, base, launchTurn, mix = null }) {
  if (projectType === 'economy' || projectType === 'specialized') return { projectType, naming: nameVariant(base, projectType) };
  if (projectType === 'category' || projectType === 'special' || !base) return { projectType, naming: await nameEntryModel(context, company, { category, launchTurn, mix }) };
  const newer = projectType === 'family' ? findNewerFamily(context, company, base, launchTurn, await loadUsedFamilies(context.simulationId)) : null;
  if (newer) return { projectType, naming: await reserveNaming(context, company, category, newer) };
  return { projectType: 'upgrade', naming: nameUpgrade(context, company, base, launchTurn) };
}

export { findNewerFamily, loadUsedFamilies, nameEntryModel, nameProjectModel };
