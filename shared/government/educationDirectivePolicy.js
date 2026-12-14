import { clampNumber, createDirectivePolicy } from './ministryDirectiveCore.js';

// Mandat ministra obrazovanja (REQ-SW-314): ciljevi, stilovi rada i normalizacija podesavanja.
const EDUCATION_GOALS = Object.freeze([
  {
    key: 'keep_level',
    label: 'Cuvanje nivoa',
    description: 'Ulaze tacno onoliko XP-a koliko treba da univerzitet ne padne nivo; prvo najjaci univerziteti.'
  },
  {
    key: 'finish_level',
    label: 'Zavrsavanje nivoa',
    description: 'Dovrsava univerzitete kojima do sledeceg nivoa fali malo XP-a.',
    threshold: { label: 'Fali najvise (% nivoa)', value: 25, min: 1, max: 100 }
  },
  {
    key: 'more_graduates',
    label: 'Vise diplomaca',
    description: 'Dize nivoe gde svaki evro donosi najvise novih diplomaca, najvise do zadatog nivoa.',
    threshold: { label: 'Najvise do nivoa', value: 10, min: 2, max: 40 }
  },
  {
    key: 'labor_shortage',
    label: 'Manjak radnika',
    description: 'Kada nezaposlenost drzave padne do praga, fabrikama vise trebaju inzenjeri nego radnici: dize univerzitete za diplomce preko praga cilja "Vise diplomaca" i gradi univerzitete i u manjim gradovima (REQ-SW-522).',
    threshold: { label: 'Nezaposlenost do (%)', value: 3, min: 0, max: 30 }
  },
  {
    key: 'new_university',
    label: 'Novi univerzitet',
    description: 'Gradi najvise jedan univerzitet po potezu, u najvecem neokupiranom gradu bez univerziteta.',
    threshold: { label: 'Grad od (stanovnika)', value: 30000, min: 1000, max: 5000000 }
  }
]);

const EDUCATION_STYLES = Object.freeze({
  balanced: { label: 'Uravnotezen', hint: 'cuva, polako dize i gradi', budgetSharePercent: 75, goals: ['keep_level', 'finish_level', 'new_university', 'more_graduates', 'labor_shortage'] },
  keeper: { label: 'Cuvar', hint: 'cuva nivoe univerziteta', budgetSharePercent: 30, goals: ['keep_level'] },
  developer: { label: 'Razvoj', hint: 'sto vise diplomaca', budgetSharePercent: 95, goals: ['keep_level', 'labor_shortage', 'new_university', 'more_graduates', 'finish_level'] }
});

const EDUCATION_DIRECTIVE_POLICY = createDirectivePolicy({
  goals: EDUCATION_GOALS,
  styles: EDUCATION_STYLES,
  defaultStyle: 'balanced',
  defaults: { maxPerUniversity: 200000 },
  normalizeExtra: (source, base) => ({ maxPerUniversity: clampNumber(source.maxPerUniversity, 0, 1e12, base.maxPerUniversity) })
});

export { EDUCATION_DIRECTIVE_POLICY, EDUCATION_GOALS, EDUCATION_STYLES };
