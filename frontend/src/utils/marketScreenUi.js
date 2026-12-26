import { categoryLabel, formatInteger, formatMoney, formatTurn } from './procurementUi';
import {
  buildNegotiationFilterTabs, buildTenderFilterTabs, contractArmyLink, countOfferedBids, describeTenderStatus,
  filterNegotiations, filterTenders, isActiveTender, resolveSelectedTender
} from './tenderScreenUi.js';

// Logika prikaza vojnog marketa (REQ-SW-1050): činjenice kupca i tendera i naslov tendera.
// Statusi, filteri i izbor su u tenderScreenUi.js. Pravila kupovine i vidljivosti ostaju na serveru.
const hasValue = (value) => value !== null && value !== undefined;
// Uslov puške je manji od 3, pa bi zaokružen na cio broj pisao pogrešnu granicu (REQ-SW-1487).
const formatCriterion = (value) => Number(value).toLocaleString('sr-RS', { maximumFractionDigits: 2 });

// Uslovi tendera kao činjenice detalja; bez kriterijuma ostaje jedan red "bez dodatnih kriterijuma".
function buildTenderFacts(tender, timeline) {
  const facts = [
    { key: 'army', label: 'Vojska', value: tender.armyName ?? '-' },
    { key: 'created', label: 'Raspisan', value: timeline ? formatTurn(tender.createdTurn, timeline) : `potez ${tender.createdTurn}` },
    { key: 'bids', label: 'Ponude', value: formatInteger(countOfferedBids(tender)) }
  ];
  if (tender.deadlineTurn) facts.push({ key: 'deadline', label: 'Isporuka', value: `najviše ${tender.deadlineTurn - tender.createdTurn} poteza` });
  const criteria = [
    ['minAttack', 'Min. napad'], ['minDefense', 'Min. odbrana'], ['minHealth', 'Min. zdravlje'], ['minPoints', 'Min. poena/kom']
  ].filter(([key]) => hasValue(tender[key]));
  criteria.forEach(([key, label]) => facts.push({ key, label, value: formatCriterion(tender[key]) }));
  if (!tender.deadlineTurn && criteria.length === 0) facts.push({ key: 'criteria', label: 'Kriterijumi', value: 'bez dodatnih' });
  return facts;
}

function describeTenderTitle(tender) {
  return `Tender #${tender.id} · ${formatInteger(tender.quantity)} kom · ${categoryLabel(tender.category)}`;
}

// Činjenice kupca u zaglavlju marketa; negativno slobodno, dospjelo i zabrana UN-a nose crveni ton i tekst.
function buildBuyerFacts(buyer) {
  if (!buyer) return [];
  const budget = buyer.budget ?? 0;
  const obligations = buyer.obligationsTotal ?? 0;
  const free = budget - obligations;
  const facts = [
    { key: 'budget', label: buyer.budgetLabel ?? 'Budžet', value: formatMoney(budget) },
    { key: 'obligations', label: 'Obaveze 8 poteza', value: formatMoney(obligations) },
    { key: 'free', label: 'Slobodno', value: formatMoney(free), tone: free < 0 ? 'red' : undefined }
  ];
  if (buyer.overdue > 0) facts.push({ key: 'overdue', label: 'Dospjelo', value: formatMoney(buyer.overdue), tone: 'red' });
  if (buyer.marketBan) facts.push({ key: 'ban', label: 'UN', value: 'Zabrana kupovine', tone: 'red' });
  return facts;
}

export {
  buildBuyerFacts, buildNegotiationFilterTabs, buildTenderFacts, buildTenderFilterTabs, contractArmyLink, countOfferedBids,
  describeTenderStatus, describeTenderTitle, filterNegotiations, filterTenders, isActiveTender, resolveSelectedTender
};
