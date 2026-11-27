import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { countNoun, formatMoney, formatNumber, formatPercent, listNames } from './chronicleFormat.js';

// Ceo tekst usvojene UN rezolucije za hroniku: preambula, odredbe po odeljcima i odnos prema ranijim rezolucijama (REQ-SW-315).
const categoryLabel = (category) => armyCategoryLabelByValue[category] ?? 'Naoruzanje';

function ruleText(rule) {
  const amount = formatNumber(rule.amount);
  switch (rule.type) {
    case 'market_embargo': return 'zabranjena je kupovina naoruzanja sa svetskog marketa';
    case 'category_embargo': return `zabranjena je kupovina naoruzanja kategorije ${categoryLabel(rule.category)}`;
    case 'un_tax': return `placa se UN taksa od ${formatPercent(rule.amount)} bruto prihoda svakog poteza`;
    case 'budget_fine': return `placa se novcana kazna od ${formatMoney(rule.amount)} svakog poteza`;
    case 'army_points_limit': return `vojska ne sme imati vise od ${amount} poena`;
    case 'territory_limit': return `drzava ne sme imati vise od ${amount} teritorija`;
    case 'category_quantity_limit': return `${categoryLabel(rule.category)}: najvise ${amount} komada`;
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
    const scope = targets.length ? `Odnosi se na: ${listNames(targets.map((name) => ({ name })))}.` : 'Odnosi se na sve clanice UN.';
    return `${capitalize(ruleText(rule))}. ${scope}`;
  });
}

const WAR_ENTRY_OUTCOMES = {
  joined: 'usla u rat',
  already_active: 'vec je bila na toj strani',
  opposing_side: 'nije usla - ratuje na suprotnoj strani',
  blocked: 'nije usla - pakt o nenapadanju ili zabrana UN',
  war_inactive: 'nije usla - rat je zavrsen'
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
      const subject = single ? `Clanica ${states} obavezuje se` : `Clanice ${states} obavezuju se`;
      return `${subject} da udje u rat ${war} na strani ${measure.warSideName ?? measure.warSide}.${outcome}`;
    }
    case 'economic_aid':
      return `Iz trezora UN isplacuje se ekonomska pomoc od ${formatMoney(measure.amountPerState)} ${single ? 'drzavi' : 'svakoj od drzava'} ${states}, u ${countNoun(measure.installmentCount, 'rati', 'rate', 'rata')}, po jedna rata svakog poteza.`;
    case 'war_neutrality':
      return `Clanicama ${states} zabranjuje se ulazak u rat ${war}, ni na jednu stranu, dok rat traje.`;
    case 'arms_trade_embargo':
      return `Uvodi se embargo na trgovinu oruzjem za ${states}: ne mogu prodavati ni kupovati naoruzanje od drugih drzava.`;
    case 'financial_sanctions':
      return `Uvode se finansijske sankcije za ${states}: zabranjeni su transferi budzeta i krediti izmedju drzava.`;
    default:
      return '';
  }
}

function supersessionArticles(row, supersedes) {
  const verb = row.resolution_type === 'repeal' ? 'Ukida se' : 'Ova rezolucija zamenjuje';
  return supersedes.map((target) => `${verb} rezolucija br. ${target.resolutionNumber} "${target.title}".`);
}

function mandateArticles(row) {
  if (!row.war_mandate_side) return [];
  const side = row.war_side_name ?? `strana ${row.war_mandate_side}`;
  return [`Vojsci UN daje se mandat da se bori u ratu "${row.war_name ?? 'Obrisan rat'}" na strani ${side}.`];
}

function imfArticles(imfLoans) {
  return imfLoans.map((loan) => `MMF odobrava kredit od ${Math.round(loan.principalAmount).toLocaleString('de-DE')} EUR drzavi ${loan.toStateName}, uz kamatu ${loan.interestPercent}% na ${loan.installmentCount} rata.`);
}

function buildResolutionDocument(row, { rules = [], measures = [], supersedes = [], imfLoans = [] }) {
  const sections = [
    { title: 'Odnos prema ranijim rezolucijama', articles: supersessionArticles(row, supersedes) },
    { title: 'Obaveze clanica', articles: ruleArticles(rules, 'limit') },
    { title: 'Ogranicenja', articles: ruleArticles(rules, 'restriction') },
    { title: 'Sankcije clanici koja prekrsi obavezu', articles: ruleArticles(rules, 'sanction') },
    { title: 'Mere', articles: measures.map(measureText).filter(Boolean) },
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
