import { clampNumber, createDirectivePolicy } from './ministryDirectiveCore.js';

// Mandat ministra infrastrukture (REQ-SW-313): ciljevi, stilovi rada i normalizacija podesavanja.
const INFRASTRUCTURE_GOALS = Object.freeze([
  {
    key: 'keep_level',
    label: 'Cuvanje infrastrukture',
    description: 'Ulaze tacno onoliko koliko infrastruktura grada propadne u potezu (2%); prvo najveci gradovi.'
  },
  {
    key: 'raise_low',
    label: 'Podizanje zaostalih',
    description: 'Dize gradove sa infrastrukturom ispod cilja do cilja; prvo najslabiji.',
    threshold: { label: 'Cilj infrastrukture', value: 50, min: 5, max: 300 }
  },
  {
    key: 'births',
    label: 'Vise rodjenih',
    description: 'Ostatak ulaze gde svaki evro najvise povecava privlacnost grada za rodjene, najvise do zadatog nivoa.',
    threshold: { label: 'Najvise do nivoa', value: 120, min: 10, max: 500 }
  }
]);

const INFRASTRUCTURE_STYLES = Object.freeze({
  balanced: { label: 'Uravnotezen', hint: 'cuva i dize zaostale', budgetSharePercent: 75, goals: ['keep_level', 'raise_low'] },
  keeper: { label: 'Cuvar', hint: 'samo sprecava propadanje', budgetSharePercent: 30, goals: ['keep_level'] },
  builder: { label: 'Graditelj', hint: 'gradi za rast stanovnistva', budgetSharePercent: 90, goals: ['keep_level', 'raise_low', 'births'] }
});

const INFRASTRUCTURE_DIRECTIVE_POLICY = createDirectivePolicy({
  goals: INFRASTRUCTURE_GOALS,
  styles: INFRASTRUCTURE_STYLES,
  defaultStyle: 'balanced',
  defaults: { maxPerCity: 50000 },
  normalizeExtra: (source, base) => ({ maxPerCity: clampNumber(source.maxPerCity, 0, 1e12, base.maxPerCity) })
});

export { INFRASTRUCTURE_DIRECTIVE_POLICY, INFRASTRUCTURE_GOALS, INFRASTRUCTURE_STYLES };
