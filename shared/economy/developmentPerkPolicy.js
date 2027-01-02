// Posebne koristi razvojnih kompanija (REQ-SW-1721), na jednom mjestu. Korist raste sa zbirom nivoa kompanija te koristi
// u kojima neko radi i ima gornju granicu (`cap`), pa se više kompanija ne gomila bez kraja. `floor` je najmanji množilac
// troška kad korist djeluje zajedno sa tehnologijom grane (REQ-SW-1722). scope: 'city' važi u gradu, 'state' za državu.
import { findDevelopmentCompanyType } from './developmentCompanyCatalog.js';

const DEVELOPMENT_PERKS = Object.freeze({
  weapon_modernization: Object.freeze({
    scope: 'state', perLevel: 0.01, cap: 0.1, floor: 0.7, label: 'Modernizacija oružja jeftinija'
  }),
  infrastructure_care: Object.freeze({
    scope: 'city', perLevel: 0.05, cap: 0.3, floor: 0.5, label: 'Infrastruktura grada sporije propada'
  }),
  factory_automation: Object.freeze({
    scope: 'city', perLevel: 0.02, cap: 0.15, floor: 0.85, label: 'Fabrikama u gradu treba manje radnika'
  }),
  health_care: Object.freeze({ scope: 'city', perLevel: 0.02, cap: 0.1, floor: 0.75, label: 'Manja smrtnost u gradu' }),
  research_network: Object.freeze({
    scope: 'city', perLevel: 0.02, cap: 0.1, floor: 0, label: 'Ostale razvojne kompanije u gradu donose više'
  }),
  weapon_design: Object.freeze({
    scope: 'state', perLevel: 0.02, cap: 0.2, floor: 0.8, label: 'Jeftiniji razvoj novog naoružanja'
  })
});

// companies: [{ typeKey, level, engineers }] (kompanije koje rade: grad nije okupiran). Vraća udio koristi 0..cap.
function resolveDevelopmentPerkShare(perkKey, companies = []) {
  const perk = DEVELOPMENT_PERKS[perkKey];
  if (!perk) return 0;
  const levels = (companies ?? [])
    .filter((company) => findDevelopmentCompanyType(company.typeKey)?.perk === perkKey && (company.engineers ?? []).length > 0)
    .reduce((sum, company) => sum + Math.max(1, Math.floor(Number(company.level) || 1)), 0);
  return Math.min(perk.cap, perk.perLevel * levels);
}

// Množilac troška (pada, smrtnosti) sa tehnologijom grane i koristi kompanija. Korist ne spušta množilac ispod `floor`,
// a nikad ne kvari ono što grana već daje.
function combineDevelopmentSaving(perkKey, branchFactor = 1, share = 0) {
  const floor = DEVELOPMENT_PERKS[perkKey]?.floor ?? 0;
  return Math.min(branchFactor, Math.max(floor, branchFactor * (1 - Math.max(0, share))));
}

// Fabrike grada sa udjelom automatizacije (čita ga resolveFactoryJobs i resolveFactoryEngineeredProfit).
function withFactoryAutomation(factories = [], companies = []) {
  const share = resolveDevelopmentPerkShare('factory_automation', companies);
  return share > 0 ? factories.map((factory) => ({ ...factory, automationShare: share })) : factories;
}

// Kompanije jednog grada sa udjelom mreže: ostale vrste donose više (`networkShare`).
function withResearchNetwork(companies = []) {
  const share = resolveDevelopmentPerkShare('research_network', companies);
  return companies.map((company) => ({
    ...company, networkShare: findDevelopmentCompanyType(company.typeKey)?.perk === 'research_network' ? 0 : share
  }));
}

export {
  DEVELOPMENT_PERKS,
  combineDevelopmentSaving,
  resolveDevelopmentPerkShare,
  withFactoryAutomation,
  withResearchNetwork
};
