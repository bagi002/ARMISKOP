import { normalizeMemberRules } from '../confederation/memberRulesPolicy.js';
import { normalizeStanceSchedule } from '../confederation/memberStanceSchedulePolicy.js';

// Pravila konfederacije u scenariju mape (REQ-SW-611 / REQ-SW-669):
// { "<clanica>": { unAllowed, armyAllowed, armyLimit, powerBias, independenceDesire } }
// (legacy powerFocus / independence i dalje prolaze kroz normalizeMemberRules).
// stanceSchedule (REQ-SW-670): [{ fromYear, toYear?, powerBias?, independenceDesire?, note? }] — vazi dok AI vodi clanicu.
// stanceLocked: true (REQ-SW-675) — stav se nikad ne pomjera dok je drzava clanica.
// Kljuc mora biti clanica konfederacije; armyLimit je najvise vojnika (prazne vojske scenarija ne krse limit).
function normalizeScenarioConfederationRules(raw, memberNames, armies = {}) {
  if (raw === undefined || raw === null) return { confederationRules: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { error: 'Pravila konfederacije u scenariju moraju biti zapis po imenu članice.' };
  const members = new Set(memberNames);
  const confederationRules = {};
  for (const [name, entry] of Object.entries(raw)) {
    if (!members.has(name)) return { error: `Scenario: "${name}" nije članica konfederacije, pa nema pravila konfederacije.` };
    const result = normalizeMemberRules(entry);
    if (result.error) return { error: `Scenario: ${name}: ${result.error}` };
    const list = armies[name] ?? [];
    if (!result.rules.armyAllowed && list.length > 0) {
      return { error: `Scenario: ${name} nema pravo na vojsku, a scenario joj daje ${list.length}.` };
    }
    const soldiers = list.reduce((sum, army) => sum + Number(army.personnel ?? 0), 0);
    if (result.rules.armyLimit != null && soldiers > result.rules.armyLimit) {
      return { error: `Scenario: ${name} ima ${soldiers} vojnika u scenariju, a limit je ${result.rules.armyLimit}.` };
    }
    const schedule = normalizeStanceSchedule(entry?.stanceSchedule);
    if (schedule.error) return { error: `Scenario: ${name}: ${schedule.error}` };
    // stanceLocked (REQ-SW-675): stav je trajan dok je clanica; raspored se tada ne koristi.
    const locked = entry?.stanceLocked === true;
    confederationRules[name] = {
      ...result.rules,
      ...(locked ? { stanceLocked: true } : {}),
      ...(!locked && schedule.schedule.length ? { stanceSchedule: schedule.schedule } : {})
    };
  }
  return { confederationRules };
}

export { normalizeScenarioConfederationRules };
