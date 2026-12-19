import { clampNumber, createDirectivePolicy } from './ministryDirectiveCore.js';

// Mandat ministra infrastrukture (REQ-SW-313): ciljevi, stilovi rada i normalizacija podesavanja.
const INFRASTRUCTURE_GOALS = Object.freeze([
  {
    key: 'keep_level',
    label: 'Cuvanje infrastrukture',
    description: 'Ulaze tacno onoliko koliko infrastruktura grada propadne u potezu (2%), najvise do nivoa 150 (ili do viseg ukljucenog cilja); iznad toga nivo sam opada. Prvo najveci gradovi.'
  },
  {
    key: 'raise_low',
    label: 'Podizanje zaostalih',
    description: 'Dize gradove sa infrastrukturom ispod cilja do cilja; prvo gdje rodjeni najvise vrijede po evru (zaposlenost) i najveci zaostatak.',
    // Default kao SFRJ (~90): ispod toga AI i dalje gradi, ne staje na starom pragu 50 (REQ-SW-1121).
    threshold: { label: 'Cilj infrastrukture', value: 90, min: 5, max: 300 }
  },
  {
    key: 'births',
    label: 'Vise rodjenih',
    description: 'Ostatak ulaze gde svaki evro najvise povecava privlacnost grada za rodjene (infrastruktura i zaposlenost), najvise do zadatog nivoa.',
    threshold: { label: 'Najvise do nivoa', value: 130, min: 10, max: 500 }
  }
]);

const INFRASTRUCTURE_STYLES = Object.freeze({
  balanced: { label: 'Uravnotezen', hint: 'cuva i dize zaostale', budgetSharePercent: 75, goals: ['keep_level', 'raise_low'] },
  keeper: { label: 'Cuvar', hint: 'cuva nivo infrastrukture', budgetSharePercent: 30, goals: ['keep_level'] },
  builder: { label: 'Graditelj', hint: 'gradi za rast stanovnistva', budgetSharePercent: 90, goals: ['keep_level', 'raise_low', 'births'] }
});

const INFRASTRUCTURE_DIRECTIVE_POLICY = createDirectivePolicy({
  goals: INFRASTRUCTURE_GOALS,
  styles: INFRASTRUCTURE_STYLES,
  defaultStyle: 'balanced',
  // Limit po gradu dovoljno visok da 8+ gradova moze dizi nivoe u istom potezu (ne 8x50k).
  defaults: { maxPerCity: 150000 },
  normalizeExtra: (source, base) => ({ maxPerCity: clampNumber(source.maxPerCity, 0, 1e12, base.maxPerCity) })
});

export { INFRASTRUCTURE_DIRECTIVE_POLICY, INFRASTRUCTURE_GOALS, INFRASTRUCTURE_STYLES };
