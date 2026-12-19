// Scenarijska AI pravila za vlade u egzilu (REQ-SW-1279, Issue #652). Vaze samo kada matičnom državom
// (pokroviteljem) upravlja AI; igrac nema ova ograničenja. Drzave se prepoznaju po imenu sa starta scenarija.
// mode 'republic_secession': finansiranje tek kada je pokrovitelj izašao iz federacije, jedinice tek kada je
// domaćin proglasio nezavisnost, ustanak tek kada je domaćin nezavisan i na njegovoj teritoriji nema jedinica
// federalne vojske (JNA). mode 'after_rump': finansiranje tek kada je počeo raspad federacije, jedinice
// unitsAfterYears, a ustanak uprisingAfterYears godina poslije formiranja krnje federacije (SRJ).
const SCENARIO_EXILE_AI_RULES = Object.freeze({
  'balkan-1950': Object.freeze({
    federation: 'FNR Jugoslavija',
    rules: Object.freeze([
      { sponsor: 'NR Srbija', hosts: ['NR Hrvatska', 'NR Bosna i Hercegovina'], mode: 'republic_secession' },
      { sponsor: 'NR Hrvatska', hosts: ['NR Bosna i Hercegovina'], mode: 'republic_secession' },
      { sponsor: 'NR Albanija', hosts: ['NR Srbija', 'FNR Jugoslavija'], mode: 'after_rump', unitsAfterYears: 3, uprisingAfterYears: 5 }
    ])
  })
});

const EXILE_AI_ACTIONS = Object.freeze({ FUND: 'fund', UNITS: 'units', UPRISING: 'uprising' });

function findScenarioExileRules(templateId) {
  return SCENARIO_EXILE_AI_RULES[String(templateId ?? '')] ?? null;
}

// Pravilo za par pokrovitelj -> domaćin (imena sa starta) ili null kada scenario ništa ne propisuje.
function findExileAiRule(scenarioRules, sponsorBaseName, hostBaseName) {
  if (!scenarioRules || !sponsorBaseName || !hostBaseName) return null;
  return scenarioRules.rules.find((rule) => rule.sponsor === sponsorBaseName && rule.hosts.includes(hostBaseName)) ?? null;
}

function yearsSince(year, fromYear) {
  return fromYear === null || fromYear === undefined ? null : Number(year) - Number(fromYear);
}

function decideSecession(action, facts) {
  if (action === EXILE_AI_ACTIONS.FUND) {
    return facts.sponsorLeftFederation ? null : 'matična država još nije izašla iz federacije';
  }
  if (action === EXILE_AI_ACTIONS.UNITS) {
    return facts.hostDeclared ? null : 'država domaćin još nije proglasila nezavisnost';
  }
  if (!facts.hostIndependent) return 'država domaćin još nije dobila nezavisnost';
  return facts.federalUnitsOnHost > 0 ? 'jedinice federalne vojske još nisu napustile teritoriju domaćina' : null;
}

function decideAfterRump(rule, action, facts) {
  if (action === EXILE_AI_ACTIONS.FUND) return facts.breakupStarted ? null : 'raspad federacije još nije počeo';
  const passed = yearsSince(facts.year, facts.rumpYear);
  const needed = action === EXILE_AI_ACTIONS.UNITS ? rule.unitsAfterYears : rule.uprisingAfterYears;
  if (passed === null) return 'krnja federacija još nije formirana';
  return passed >= needed ? null : `od formiranja krnje federacije nije prošlo ${needed} godina`;
}

// facts: { year, sponsorLeftFederation, hostDeclared, hostIndependent, federalUnitsOnHost, breakupStarted, rumpYear }.
// Vraća { allowed: true } ili { allowed: false, reason }.
function decideExileAiAction(rule, action, facts = {}) {
  if (!rule) return { allowed: true };
  const reason = rule.mode === 'after_rump' ? decideAfterRump(rule, action, facts) : decideSecession(action, facts);
  return reason ? { allowed: false, reason: `scenario: ${reason}` } : { allowed: true };
}

export { EXILE_AI_ACTIONS, SCENARIO_EXILE_AI_RULES, decideExileAiAction, findExileAiRule, findScenarioExileRules };
