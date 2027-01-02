// Učinci perkova kao čiste funkcije (REQ-SW-1652..1655). Nijedan učinak se ne sabira sa istim učinkom drugog inženjera.
import { hasWorkPerk } from './engineerWorkPerk.js';

const PLANT_MASTER_BONUS = 0.25;
const FOREMAN_XP_BONUS = 0.2;
const RESEARCHER_BONUS = 0.25;
const MENTOR_XP_BONUS = 0.1;
const DESIGNER_BONUS = 0.1;
const TEAM_LEAD_BONUS = 0.05;
const TEAM_LEAD_COLLEAGUES = 2;

// Majstor pogona: njegov nivo u zbiru vještine fabrike vrijedi 25 % više.
function resolveFactorySkillLevel(engineer) {
  const level = Math.max(0, Number(engineer?.level) || 0);
  return hasWorkPerk(engineer, 'plantMaster') ? level * (1 + PLANT_MASTER_BONUS) : level;
}

// Poslovođa: +20 % iskustva ako u istoj fabrici radi poslovođa koji nije on sam.
function resolveForemanXpFactor(engineer, colleagues = []) {
  return colleagues.some((other) => other.id !== engineer.id && hasWorkPerk(other, 'foreman')) ? 1 + FOREMAN_XP_BONUS : 1;
}

// Istraživač: poeni istraživanja jednog inženjera u centru; basePoints daje centar (#1180).
function resolveResearcherPoints(engineer, basePoints) {
  return basePoints * (hasWorkPerk(engineer, 'researcher') ? 1 + RESEARCHER_BONUS : 1);
}

// Mentor: početno iskustvo diplomca univerziteta u čijem centru radi bar jedan mentor (#1180).
function resolveMentoredStartXp(startXp, centerEngineers = []) {
  return centerEngineers.some((engineer) => hasWorkPerk(engineer, 'mentor')) ? startXp * (1 + MENTOR_XP_BONUS) : startXp;
}

// Razvojna kompanija (#1181): members = inženjeri jedne kompanije [{ id, revenue, workPerks }].
// Vođa tima pokriva sebe i dvoje kolega sa najvećim prihodom koje drugi vođa ne pokriva; vraća Map(id -> prihod).
function resolveCompanyRevenue(members = []) {
  const ranked = [...members].sort((left, right) => right.revenue - left.revenue || left.id - right.id);
  const covered = new Set(ranked.filter((member) => hasWorkPerk(member, 'teamLead')).map((member) => member.id));
  let places = covered.size * TEAM_LEAD_COLLEAGUES;
  ranked.forEach((member) => {
    if (places <= 0 || covered.has(member.id)) return;
    covered.add(member.id);
    places -= 1;
  });
  return new Map(members.map((member) => [member.id, member.revenue
    * (hasWorkPerk(member, 'designer') ? 1 + DESIGNER_BONUS : 1)
    * (covered.has(member.id) ? 1 + TEAM_LEAD_BONUS : 1)]));
}

// Procjena pri izboru posla: Vođa tima računa da su dvoje kolega slični njemu.
function resolveCompanyPerkFactor(engineer) {
  return (hasWorkPerk(engineer, 'designer') ? 1 + DESIGNER_BONUS : 1)
    * (hasWorkPerk(engineer, 'teamLead') ? 1 + TEAM_LEAD_BONUS * (1 + TEAM_LEAD_COLLEAGUES) : 1);
}

// Poslovođa i Mentor ne mijenjaju zaradu tog poteza, ali mjesto gdje rade inženjeru vrijedi više.
const PERK_PULL = Object.freeze({ factory: ['foreman', 1.1], science: ['mentor', 1.25] });

function resolvePerkPull(engineer, placeType) {
  const [key, factor] = PERK_PULL[placeType] ?? [];
  return key && hasWorkPerk(engineer, key) ? factor : 1;
}

// Perkovi od kojih zavisi procjena mjesta, kao mali broj za ključ pamćenja procjena.
const EARNING_PERKS = Object.freeze(['plantMaster', 'researcher', 'designer', 'teamLead']);
const resolvePerkSignature = (engineer) => EARNING_PERKS
  .reduce((mask, key, index) => mask | (hasWorkPerk(engineer, key) ? 1 << index : 0), 0);

export {
  DESIGNER_BONUS,
  FOREMAN_XP_BONUS,
  MENTOR_XP_BONUS,
  PLANT_MASTER_BONUS,
  RESEARCHER_BONUS,
  TEAM_LEAD_BONUS,
  TEAM_LEAD_COLLEAGUES,
  resolveCompanyPerkFactor,
  resolveCompanyRevenue,
  resolveFactorySkillLevel,
  resolveForemanXpFactor,
  resolveMentoredStartXp,
  resolvePerkPull,
  resolvePerkSignature,
  resolveResearcherPoints
};
