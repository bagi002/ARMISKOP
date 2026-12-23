import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { countNoun, formatMoney, formatNumber, formatPercent, listNames } from './chronicleFormat.js';

// Ceo tekst usvojene UN rezolucije za hroniku: preambula, odredbe po odeljcima i odnos prema ranijim rezolucijama (REQ-SW-315).
const categoryLabel = (category) => armyCategoryLabelByValue[category] ?? 'Naoružanje';

function ruleText(rule) {
  const amount = formatNumber(rule.amount);
  switch (rule.type) {
    case 'market_embargo': return 'zabranjena je kupovina naoružanja sa svjetskog marketa';
    case 'category_embargo': return `zabranjena je kupovina naoružanja kategorije ${categoryLabel(rule.category)}`;
    case 'un_tax': return `plaća se UN taksa od ${formatPercent(rule.amount)} bruto prihoda svakog poteza`;
    case 'budget_fine': return `plaća se novčana kazna od ${formatMoney(rule.amount)} svakog poteza`;
    case 'army_points_limit': return `vojska ne smije imati više od ${amount} poena`;
    case 'territory_limit': return `država ne smije imati više od ${amount} teritorija`;
    case 'category_quantity_limit': return `${categoryLabel(rule.category)}: najviše ${amount} komada`;
    default: return rule.type;
  }
}

const capitalize = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

// Isto pravilo doneto za vise clanica pise se kao jedan clan sa spiskom clanica.
function groupRules(rules) {
  const groups = new Map();
  for (const rule of rules) {
    const key = `${rule.type}|${rule.category ?? ''}|${rule.amount ?? ''}`;
    if (!groups.has(key)) groups.set(key, { rule, targets: [] });
    if (rule.targetScope === 'state') groups.get(key).targets.push(rule.targetStateName);
  }
  return [...groups.values()];
}

function ruleArticles(rules, kind) {
  return groupRules(rules.filter((rule) => rule.kind === kind)).map(({ rule, targets }) => {
    if (kind === 'sanction') return `${capitalize(ruleText(rule))}.`;
    const scope = targets.length ? `Odnosi se na: ${listNames(targets.map((name) => ({ name })))}.` : 'Odnosi se na sve članice UN.';
    return `${capitalize(ruleText(rule))}. ${scope}`;
  });
}

const WAR_ENTRY_OUTCOMES = {
  joined: 'ušla u rat',
  already_active: 'već je bila na toj strani',
  opposing_side: 'nije ušla - ratuje na suprotnoj strani',
  blocked: 'nije ušla - pakt o nenapadanju ili zabrana UN',
  war_inactive: 'nije ušla - rat je završen'
};

function measureText(measure) {
  const states = listNames(measure.states.map((state) => ({ name: state.stateName }))) || '-';
  const war = `"${measure.warName ?? 'Obrisan rat'}"`;
  const single = measure.states.length === 1;
  switch (measure.measureType) {
    case 'war_entry': {
      const outcome = Array.isArray(measure.result) && measure.result.length
        ? ` Ishod: ${measure.result.map((entry) => `${entry.stateName} ${WAR_ENTRY_OUTCOMES[entry.outcome] ?? entry.outcome}`).join('; ')}.`
        : '';
      const subject = single ? `Članica ${states} obavezuje se` : `Članice ${states} obavezuju se`;
      return `${subject} da uđe u rat ${war} na strani ${measure.warSideName ?? measure.warSide}.${outcome}`;
    }
    case 'economic_aid':
      return `Iz trezora UN isplaćuje se ekonomska pomoć od ${formatMoney(measure.amountPerState)} ${single ? 'državi' : 'svakoj od država'} ${states}, u ${countNoun(measure.installmentCount, 'rati', 'rate', 'rata')}, po jedna rata svakog poteza.`;
    case 'war_neutrality':
      return `Članicama ${states} zabranjuje se ulazak u rat ${war}, ni na jednu stranu, dok rat traje.`;
    case 'arms_trade_embargo':
      return `Uvodi se embargo na trgovinu oružjem za ${states}: ne mogu prodavati ni kupovati naoružanje od drugih država.`;
    case 'financial_sanctions':
      return `Uvode se finansijske sankcije za ${states}: zabranjeni su transferi budžeta i krediti između država.`;
    default:
      return '';
  }
}

function supersessionArticles(row, supersedes) {
  const verb = row.resolution_type === 'repeal' ? 'Ukida se' : 'Ova rezolucija zamjenjuje';
  return supersedes.map((target) => `${verb} rezolucija br. ${target.resolutionNumber} "${target.title}".`);
}

function mandateArticles(row) {
  if (!row.war_mandate_side) return [];
  const side = row.war_side_name ?? `strana ${row.war_mandate_side}`;
  return [`Vojsci UN daje se mandat da se bori u ratu "${row.war_name ?? 'Obrisan rat'}" na strani ${side}.`];
}

function imfArticles(imfLoans) {
  return imfLoans.map((loan) => `MMF odobrava kredit od ${Math.round(loan.principalAmount).toLocaleString('de-DE')} EUR državi ${loan.toStateName}, uz kamatu ${loan.interestPercent}% na ${loan.installmentCount} rata.`);
}

function buildResolutionDocument(row, { rules = [], measures = [], supersedes = [], imfLoans = [] }) {
  const sections = [
    { title: 'Odnos prema ranijim rezolucijama', articles: supersessionArticles(row, supersedes) },
    { title: 'Obaveze članica', articles: ruleArticles(rules, 'limit') },
    { title: 'Ograničenja', articles: ruleArticles(rules, 'restriction') },
    { title: 'Sankcije članici koja prekrši obavezu', articles: ruleArticles(rules, 'sanction') },
    { title: 'Mjere', articles: measures.map(measureText).filter(Boolean) },
    { title: 'Mandat UN vojske', articles: mandateArticles(row) },
    { title: 'MMF krediti', articles: imfArticles(imfLoans) }
  ].filter((section) => section.articles.length);
  return {
    number: Number(row.resolution_number),
    title: row.title,
    preamble: String(row.description ?? '').trim(),
    proposer: row.proposer_name ?? null,
    decided: row.decided_year ? { year: Number(row.decided_year), month: Number(row.decided_month ?? 1) } : null,
    sections
  };
}

export { buildResolutionDocument };
