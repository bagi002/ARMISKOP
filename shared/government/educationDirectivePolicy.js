import { clampNumber, createDirectivePolicy } from './ministryDirectiveCore.js';

// Mandat ministra obrazovanja (REQ-SW-314): ciljevi, stilovi rada i normalizacija podesavanja.
const EDUCATION_GOALS = Object.freeze([
  {
    key: 'keep_level',
    label: 'Čuvanje nivoa',
    description: 'Ulaže tačno onoliko XP-a koliko treba da univerzitet ne padne nivo (prvo najjači), a onda naučne centre u kojima ljudi rade i koji se isplate.'
  },
  {
    key: 'science_centers',
    label: 'Naučni centri',
    description: 'Gradi centar uz univerzitet ili diže pun centar kada ima inženjera koji će doći i kada se isplati; najviše jedno po potezu.'
  },
  {
    key: 'finish_level',
    label: 'Završavanje nivoa',
    description: 'Dovršava univerzitete kojima do sljedećeg nivoa fali malo XP-a.',
    threshold: { label: 'Fali najviše (% nivoa)', value: 25, min: 1, max: 100 }
  },
  {
    key: 'more_graduates',
    label: 'Više diplomaca',
    description: 'Diže nivoe gdje svaki evro donosi najviše novih diplomaca, najviše do zadatog nivoa.',
    threshold: { label: 'Najviše do nivoa', value: 10, min: 2, max: 40 }
  },
  {
    key: 'labor_shortage',
    label: 'Manjak radnika',
    description: 'Kada nezaposlenost države padne do praga, fabrikama više trebaju inženjeri nego radnici: diže univerzitete za diplomce preko praga cilja "Više diplomaca" i gradi univerzitete i u manjim gradovima (REQ-SW-522).',
    threshold: { label: 'Nezaposlenost do (%)', value: 3, min: 0, max: 30 }
  },
  {
    key: 'new_university',
    label: 'Novi univerzitet',
    description: 'Gradi najviše jedan univerzitet po potezu, u najvećem neokupiranom gradu bez univerziteta.',
    threshold: { label: 'Grad od (stanovnika)', value: 30000, min: 1000, max: 5000000 }
  }
]);

const EDUCATION_STYLES = Object.freeze({
  balanced: { label: 'Uravnotežen', hint: 'čuva, polako diže i gradi', budgetSharePercent: 75, goals: ['keep_level', 'finish_level', 'new_university', 'science_centers', 'more_graduates', 'labor_shortage'] },
  keeper: { label: 'Čuvar', hint: 'čuva nivoe univerziteta', budgetSharePercent: 30, goals: ['keep_level'] },
  developer: { label: 'Razvoj', hint: 'što više diplomaca', budgetSharePercent: 95, goals: ['keep_level', 'science_centers', 'labor_shortage', 'new_university', 'more_graduates', 'finish_level'] }
});

const EDUCATION_DIRECTIVE_POLICY = createDirectivePolicy({
  goals: EDUCATION_GOALS,
  styles: EDUCATION_STYLES,
  defaultStyle: 'balanced',
  defaults: { maxPerUniversity: 200000 },
  normalizeExtra: (source, base) => ({ maxPerUniversity: clampNumber(source.maxPerUniversity, 0, 1e12, base.maxPerUniversity) })
});

export { EDUCATION_DIRECTIVE_POLICY, EDUCATION_GOALS, EDUCATION_STYLES };
