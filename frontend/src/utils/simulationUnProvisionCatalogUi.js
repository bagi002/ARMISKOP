import { UN_MEASURE_LIMITS } from '../../../shared/un/unMeasureCatalog.js';
import { unRuleTypeCatalog } from './simulationUnRuleCatalogUi';
import { resolveMeasureOption } from './simulationUnMeasureUi';
import { addResolutionMeasure, setPeacekeepingDraft, setWarMandateDraft } from './simulationUnResolutionDraftUi';
import { toggleClauseType } from './simulationUnRuleUi';

const rule = (kind, ruleType) => ({ id: `${kind}:${ruleType}`, source: 'rule', kind, ruleType, label: unRuleTypeCatalog[ruleType].label });
const measure = (measureType) => ({ id: `measure:${measureType}`, source: 'measure', measureType, label: resolveMeasureOption(measureType).label });
const mandate = { id: 'mandate', source: 'mandate', label: 'Mandat UN vojske' };
const peacekeeping = { id: 'peacekeeping', source: 'peacekeeping', label: 'Mirovna misija' };

// Paleta odredbi grupisana po temi (REQ-SW-204); jedna rezolucija moze kombinovati stavke iz svih grupa.
const unProvisionGroups = [
  { key: 'economy', title: 'Ekonomija', items: [rule('restriction', 'un_tax'), measure('economic_aid'), measure('financial_sanctions')] },
  {
    key: 'arms',
    title: 'Naoružanje i trgovina',
    items: [rule('restriction', 'market_embargo'), rule('restriction', 'category_embargo'), measure('arms_trade_embargo')]
  },
  { key: 'war', title: 'Rat i bezbjednost', items: [measure('war_entry'), measure('war_neutrality'), mandate, peacekeeping] },
  {
    key: 'limits',
    title: 'Obaveze članica',
    items: [rule('limit', 'army_points_limit'), rule('limit', 'territory_limit'), rule('limit', 'category_quantity_limit')]
  },
  {
    key: 'sanctions',
    title: 'Sankcije pri kršenju obaveza',
    items: [rule('sanction', 'market_embargo'), rule('sanction', 'category_embargo'), rule('sanction', 'un_tax'), rule('sanction', 'budget_fine')]
  }
];

function isProvisionItemAdded(draft, item) {
  if (item.source === 'rule') return draft.clauses[item.kind].enabled.includes(item.ruleType);
  if (item.source === 'mandate') return draft.warMandate.enabled;
  if (item.source === 'peacekeeping') return Boolean(draft.peacekeepingMission?.enabled);
  return false;
}

function resolveProvisionItemBlocker(draft, item, mandateWarOptions) {
  if (isProvisionItemAdded(draft, item)) return 'Već je dodato.';
  if (item.source === 'rule' && item.kind === 'sanction' && draft.clauses.limit.enabled.length === 0) {
    return 'Prvo dodaj bar jednu obavezu članice.';
  }
  if (item.source === 'measure' && draft.measures.length >= UN_MEASURE_LIMITS.maxMeasures) {
    return `Najviše ${UN_MEASURE_LIMITS.maxMeasures} mjera po rezoluciji.`;
  }
  if (item.source === 'mandate' && mandateWarOptions.length === 0) return 'Nema aktivnih ratova.';
  return '';
}

function addProvisionItem(draft, item) {
  if (item.source === 'rule') return toggleClauseType(draft, item.kind, item.ruleType);
  if (item.source === 'measure') return addResolutionMeasure(draft, item.measureType);
  if (item.source === 'peacekeeping') return setPeacekeepingDraft(draft, { enabled: true, durationTurns: 12 });
  return setWarMandateDraft(draft, { enabled: true });
}

// Uklanjanje poslednje obaveze uklanja i sankcije, jer one bez obaveza nemaju sta da prate.
function removeRuleProvision(draft, kind, ruleType) {
  const nextDraft = toggleClauseType(draft, kind, ruleType);
  if (kind !== 'limit' || nextDraft.clauses.limit.enabled.length > 0) return nextDraft;
  return { ...nextDraft, clauses: { ...nextDraft.clauses, sanction: { ...nextDraft.clauses.sanction, enabled: [] } } };
}

export { addProvisionItem, removeRuleProvision, resolveProvisionItemBlocker, unProvisionGroups };
