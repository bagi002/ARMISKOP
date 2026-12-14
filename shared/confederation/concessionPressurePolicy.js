import { BARGAINING } from './bargainingPolicy.js';
import { secessionIntent } from './memberLeveragePolicy.js';
import { STANCE_SCHEDULE_STEP, advanceStanceBySchedule, findActiveScheduleEntry } from './memberStanceSchedulePolicy.js';
import { INDEPENDENCE_DESIRE, normalizeMemberStance } from './memberStancePolicy.js';

// Mali ustupci KF ubrzavaju teznju ka nezavisnosti (REQ-SW-788, Issue #156).
// Uskracenost 0..1: doprinos (90% i vise = bez ustupka, 30% = pun ustupak), vojska i clanstvo u UN.
// Pritisak = uskracenost x namjera izlaska: do zelje 50% (autonomija, REQ-SW-741) ga nema, pun je od 70%.
// Doprinos se samo cita; ovo pravilo ga ne mijenja.
const CONCESSION_PRESSURE = Object.freeze({
  contributionWeight: 0.6,
  armyWeight: 0.25,
  unWeight: 0.15,
  limitedArmyShare: 0.5,
  // Najvise toliko iznad cilja rasporeda i toliko brze po potezu, pri punom pritisku.
  targetBonusMax: 20,
  stepBonusMax: 3
});

function concessionDeprivation({ contributionPercent, armyAllowed, armyLimit, unAllowed } = {}) {
  const conceded = (BARGAINING.concededContributionFrom - (Number(contributionPercent) || 0)) / BARGAINING.concededContributionSpan;
  const contribution = 1 - Math.max(0, Math.min(1, conceded));
  const unlimited = armyLimit === null || armyLimit === undefined;
  const army = !armyAllowed ? 1 : unlimited ? 0 : CONCESSION_PRESSURE.limitedArmyShare;
  return CONCESSION_PRESSURE.contributionWeight * contribution
    + CONCESSION_PRESSURE.armyWeight * army
    + CONCESSION_PRESSURE.unWeight * (unAllowed ? 0 : 1);
}

function concessionPressure(independenceDesire, rights) {
  return concessionDeprivation(rights) * secessionIntent({ independenceDesire });
}

// Jedan potez stava AI clanice: raspored (REQ-SW-670) uz visi cilj i brzi rast zelje pod pritiskom.
// Bez cilja u rasporedu zelja raste samo od pritiska. Vraca { changed, before, after }.
function advanceStanceUnderPressure(current, schedule, year, rights) {
  const before = normalizeMemberStance(current).stance;
  const entry = findActiveScheduleEntry(schedule, year);
  const scheduled = entry?.independenceDesire ?? null;
  const pressure = concessionPressure(scheduled ?? before.independenceDesire, rights);
  const stepBonus = Math.round(CONCESSION_PRESSURE.stepBonusMax * pressure);
  const target = Math.min(INDEPENDENCE_DESIRE.max, scheduled === null
    ? before.independenceDesire + stepBonus
    : Math.round(scheduled + CONCESSION_PRESSURE.targetBonusMax * pressure));
  const rising = target > before.independenceDesire;
  const { after } = advanceStanceBySchedule(
    before,
    [{ ...entry, fromYear: year, toYear: year, independenceDesire: target }],
    year,
    { ...STANCE_SCHEDULE_STEP, independenceDesire: STANCE_SCHEDULE_STEP.independenceDesire + (rising ? stepBonus : 0) }
  );
  return {
    changed: after.powerBias !== before.powerBias || after.independenceDesire !== before.independenceDesire,
    before,
    after
  };
}

export { CONCESSION_PRESSURE, advanceStanceUnderPressure, concessionDeprivation, concessionPressure };
