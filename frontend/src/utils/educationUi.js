import { ENGINEER_PROFESSIONS } from '../../../shared/education/index.js';
import { ENGINEER_SKILLS, resolveMarginalSkillEffect } from '../../../shared/education/index.js';

const SKILL_ICONS = Object.freeze({ rationalization: '⚙', productivity: '▲', development: '⚒', maintenance: '⛨' });
const SKILL_SHORT = Object.freeze({
  rationalization: 'radnika',
  productivity: 'profita',
  development: 'cijene XP poena',
  maintenance: 'pada XP-a'
});
const SKILL_SIGN = Object.freeze({ rationalization: '−', productivity: '+', development: '−', maintenance: '−' });
// Iste boje kao --skill-* promenljive u simulation-education.css (SVG grafikoni ne citaju CSS klase).
const SKILL_COLORS = Object.freeze({
  rationalization: '#4f8cff',
  productivity: '#3ecf8e',
  development: '#f5a524',
  maintenance: '#9aa4b2'
});
const SKILL_BY_KEY = new Map(ENGINEER_SKILLS.map((skill) => [skill.key, skill]));

const PROFILE_OPTIONS = Object.freeze([
  { value: 'general', label: 'Opšti', title: 'Sve vještine podjednako' },
  ...ENGINEER_SKILLS.map((skill) => ({
    value: skill.key,
    label: skill.label,
    title: `${skill.label}: ${skill.effect}`
  }))
]);

const STATUS_LABELS = Object.freeze({ employed: 'Zaposlen', unemployed: 'Nezaposlen', government: 'U vladi', diplomat: 'Diplomata' });

function skillMeta(key) {
  const skill = SKILL_BY_KEY.get(key);
  return {
    key,
    label: skill?.label ?? key,
    effect: skill?.effect ?? '',
    icon: SKILL_ICONS[key] ?? '•',
    max: skill?.max ?? 0
  };
}

function profileLabel(profile) {
  return profile === 'general' ? 'Opšti' : skillMeta(profile).label;
}

function profileIcon(profile) {
  return profile === 'general' ? '◎' : skillMeta(profile).icon;
}

// Boja bedza nivoa prati raspon (1-3, 4-6, 7-9, 10+), bez gornje granice.
function levelTone(level) {
  if (level >= 10) return 'tier-4';
  if (level >= 7) return 'tier-3';
  if (level >= 4) return 'tier-2';
  return 'tier-1';
}

function initials(firstName, lastName) {
  return `${String(firstName ?? '').charAt(0)}${String(lastName ?? '').charAt(0)}`.toUpperCase();
}

function formatShare(value, digits = 1) {
  return `${(Number(value || 0) * 100).toLocaleString('sr-RS', { maximumFractionDigits: digits, minimumFractionDigits: 0 })}%`;
}

function formatSkillEffect(key, value) {
  return `${SKILL_SIGN[key] ?? '+'}${formatShare(value)} ${SKILL_SHORT[key] ?? ''}`.trim();
}

// Kratak zbir efekata fabrike, npr. "−8% radnika · +12% profita".
function summarizeFactoryEffects(effects) {
  if (!effects) return '';
  return ENGINEER_SKILLS
    .filter((skill) => (effects[skill.key] ?? 0) > 0.0005)
    .map((skill) => formatSkillEffect(skill.key, effects[skill.key]))
    .join(' · ');
}

function marginalGain(effects, skillKey, level) {
  return resolveMarginalSkillEffect(skillKey, effects?.levelSums?.[skillKey] ?? 0, level);
}

function engineerPath(simulationId, engineerId) {
  return `/simulations/${simulationId}/engineers?engineer=${engineerId}`;
}

// Ocekivani broj diplomaca citljivo: "1 na ~5 poteza" ispod jednog, inace "1,4 po potezu".
function describeGraduateRate(expected) {
  const value = Number(expected) || 0;
  if (value <= 0) return 'nema diplomaca';
  if (value < 1) return `1 na ~${Math.round(1 / value)} poteza`;
  return `${value.toLocaleString('sr-RS', { maximumFractionDigits: 1 })} po potezu`;
}

function formatLevelRange(range) {
  if (!range) return '-';
  return range.min === range.max ? `nivo ${range.min}` : `nivo ${range.min}-${range.max}`;
}

function turnsToYears(turns) {
  const years = turns / 4;
  return `${years.toLocaleString('sr-RS', { maximumFractionDigits: 1 })} god.`;
}

// Usmjerenje na struke: istaknute struke sa udjelom, ili „sve struke jednako“ (REQ-SW-1749).
function describeProfessionFocus(shares, limit = 2) {
  const entries = ENGINEER_PROFESSIONS.map((entry) => ({ ...entry, share: Number(shares?.[entry.key] ?? 0) }));
  const values = entries.map((entry) => entry.share);
  if (Math.max(...values) - Math.min(...values) < 0.001) return 'sve struke jednako';
  return entries.filter((entry) => entry.share > 0).sort((left, right) => right.share - left.share).slice(0, limit)
    .map((entry) => `${entry.label} ${Math.round(entry.share * 100)}%`).join(', ');
}

const describeCenter = (center) => (center
  ? `${center.branchLabel} nv. ${center.level} · ${center.researchers} / ${center.places}`
  : 'nema centra');

export {
  describeCenter,
  describeProfessionFocus,
  PROFILE_OPTIONS,
  SKILL_COLORS,
  STATUS_LABELS,
  describeGraduateRate,
  engineerPath,
  formatLevelRange,
  formatShare,
  formatSkillEffect,
  initials,
  levelTone,
  marginalGain,
  profileIcon,
  profileLabel,
  skillMeta,
  summarizeFactoryEffects,
  turnsToYears
};
