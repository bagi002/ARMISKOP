// Korist koju bi inženjeru donio svaki perk njegovog mjesta (REQ-SW-1651). Brojke služe samo za poređenje
// dva perka istog mjesta: u fabrici su „nivoi inženjera“, u centru poeni istraživanja, u kompaniji prihod.
import { hasWorkPerk } from './engineerWorkPerk.js';
import {
  FOREMAN_XP_BONUS, MENTOR_XP_BONUS, PLANT_MASTER_BONUS, RESEARCHER_BONUS, resolveCompanyRevenue
} from './engineerPerkEffects.js';
import { ENGINEER_XP_STEP, resolveEngineerXpGain } from './engineerPolicy.js';

// Dodatno iskustvo se skuplja postepeno, pa se računa prosječno stanje tokom ostatka karijere.
const averageTurns = (remainingTurns) => Math.max(0, Number(remainingTurns) || 0) / 2;

// colleagues: ostali inženjeri fabrike [{ id, level, remainingTurns, workPerks }].
function resolveFactoryPerkBenefits({ engineer, colleagues = [], factoryLevel = 1, remainingTurns = 0 }) {
  const foremen = colleagues.filter((other) => hasWorkPerk(other, 'foreman'));
  const xpPerTurn = FOREMAN_XP_BONUS * resolveEngineerXpGain(factoryLevel);
  const foreman = colleagues.reduce((sum, other) => {
    // Kolega kojeg već pokriva drugi poslovođa ne dobija ništa novo.
    if (foremen.some((lead) => lead.id !== other.id)) return sum;
    const turns = averageTurns(Math.min(remainingTurns, other.remainingTurns ?? remainingTurns));
    return sum + (xpPerTurn * turns) / (ENGINEER_XP_STEP * Math.max(1, other.level));
  }, 0);
  return { plantMaster: PLANT_MASTER_BONUS * engineer.level, foreman };
}

// Jedan nivo inženjera više daje oko pola poena istraživanja po potezu (nivo^0,75 oko uobičajenih nivoa).
const POINTS_PER_LEVEL = 0.5;

// expectedGraduates po potezu i prosječan početni nivo daje univerzitet centra (#1180).
function resolveCenterPerkBenefits({
  basePoints = 0, colleagues = [], expectedGraduates = 0, startLevel = 1, remainingTurns = 0
}) {
  const hasMentor = colleagues.some((other) => hasWorkPerk(other, 'mentor'));
  // 10 % više iskustva je oko 5 % viši nivo; mentor vrijedi dok radi, pa se sabiraju diplomci tog vremena.
  const mentor = hasMentor ? 0 : expectedGraduates * averageTurns(remainingTurns) * startLevel * (MENTOR_XP_BONUS / 2) * POINTS_PER_LEVEL;
  return { researcher: RESEARCHER_BONUS * basePoints, mentor };
}

// members: svi inženjeri kompanije uključujući njega [{ id, revenue, workPerks }].
function resolveCompanyPerkBenefits({ engineer, members = [] }) {
  const total = (list) => [...resolveCompanyRevenue(list).values()].reduce((sum, value) => sum + value, 0);
  const withPerk = (key) => members.map((member) => (member.id === engineer.id
    ? { ...member, workPerks: [...(member.workPerks ?? []), { key }] } : member));
  const now = total(members);
  return { designer: total(withPerk('designer')) - now, teamLead: total(withPerk('teamLead')) - now };
}

export {
  resolveCenterPerkBenefits,
  resolveCompanyPerkBenefits,
  resolveFactoryPerkBenefits
};
