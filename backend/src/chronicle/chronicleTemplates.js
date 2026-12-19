import { pickVariant } from './chronicleFormat.js';
import { armedGroupsEventLinks, armedGroupsTemplates } from './chronicleArmedGroupsTemplates.js';
import { diplomacyEventLinks, diplomacyTemplates } from './chronicleDiplomacyTemplates.js';
import { economyEventLinks, economyTemplates } from './chronicleEconomyTemplates.js';
import { marketEventLinks, marketTemplates } from './chronicleMarketTemplates.js';
import { politicsEventLinks, politicsTemplates } from './chroniclePoliticsTemplates.js';
import { educationEventLinks, educationTemplates } from './chronicleEducationTemplates.js';
import { factoryEventLinks, factoryTemplates } from './chronicleFactoryTemplates.js';
import { financeEventLinks, financeTemplates } from './chronicleFinanceTemplates.js';
import { frontTemplates, renderAttachedReport } from './chronicleFrontTemplates.js';
import { governmentEventLinks, governmentTemplates } from './chronicleGovernmentTemplates.js';
import { industryEventLinks, industryTemplates } from './chronicleIndustryTemplates.js';
import { militaryEventLinks, militaryTemplates } from './chronicleMilitaryTemplates.js';
import { trendEventLinks, trendTemplates } from './chronicleTrendTemplates.js';
import { secessionTalksLinks, secessionTalksTemplates } from './chronicleSecessionTalksTemplates.js';
import { treatyEventLinks, treatyTemplates } from './chronicleTreatyTemplates.js';
import { unEventLinks, unTemplates } from './chronicleUnTemplates.js';
import { warEventLinks, warTemplates } from './chronicleWarTemplates.js';
import { worldEventLinks, worldTemplates } from './chronicleWorldTemplates.js';

const TEMPLATE_GROUPS = [
  { templates: warTemplates, links: warEventLinks },
  { templates: diplomacyTemplates, links: diplomacyEventLinks },
  { templates: treatyTemplates, links: treatyEventLinks },
  { templates: secessionTalksTemplates, links: secessionTalksLinks },
  { templates: politicsTemplates, links: politicsEventLinks },
  { templates: governmentTemplates, links: governmentEventLinks },
  { templates: economyTemplates, links: economyEventLinks },
  { templates: marketTemplates, links: marketEventLinks },
  { templates: frontTemplates, links: warEventLinks },
  { templates: worldTemplates, links: worldEventLinks },
  { templates: trendTemplates, links: trendEventLinks },
  { templates: militaryTemplates, links: militaryEventLinks },
  { templates: armedGroupsTemplates, links: armedGroupsEventLinks },
  { templates: industryTemplates, links: industryEventLinks },
  { templates: factoryTemplates, links: factoryEventLinks },
  { templates: financeTemplates, links: financeEventLinks },
  { templates: educationTemplates, links: educationEventLinks },
  { templates: unTemplates, links: unEventLinks }
];

// Pretvara dogadjaj u vest: naslov, telo, detalji i linkovi ka drzavama, gradovima, ratovima, bitkama, kompanijama i UN
// (REQ-SW-241, REQ-SW-243). Izvestaj pripojen pri spajanju dopunjuje telo i detalje vesti o zavrsetku.
function renderChronicleStory(event, simulationId, turnNumber) {
  const group = TEMPLATE_GROUPS.find(({ templates }) => templates[event.type]);
  if (!group) return null;
  const variants = group.templates[event.type];
  const variant = variants[pickVariant(`${simulationId}:${turnNumber}:${event.key}`, variants.length)];
  const rendered = variant(event.payload);
  const attached = event.payload.report ? renderAttachedReport(event.payload.report) : null;
  const streak = event.payload.streak ? ` Ovo je ${event.payload.streak}. potez zaredom.` : '';
  return {
    key: event.key,
    type: event.type,
    category: event.category,
    importance: event.importance,
    title: rendered.title,
    body: `${rendered.body}${attached ? ` ${attached.body}` : ''}${streak}`,
    details: [...(rendered.details ?? []), ...(attached?.details ?? [])],
    links: group.links(event.type, event.payload),
    ...(rendered.document ? { document: rendered.document } : {}),
    ...(rendered.cabinet ? { cabinet: rendered.cabinet } : {})
  };
}

export { renderChronicleStory };
