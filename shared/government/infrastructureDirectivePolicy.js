import { clampNumber, createDirectivePolicy } from './ministryDirectiveCore.js';

// Mandat ministra infrastrukture (REQ-SW-313): ciljevi, stilovi rada i normalizacija podesavanja.
const INFRASTRUCTURE_GOALS = Object.freeze([
  {
    key: 'keep_level',
    label: 'Čuvanje infrastrukture',
    description: 'Ulaže tačno onoliko koliko infrastruktura grada propadne u potezu (2%), najviše do nivoa 150 (ili do višeg uključenog cilja); iznad toga nivo sam opada. Prvo najveći gradovi.'
  },
  {
    key: 'raise_low',
    label: 'Podizanje zaostalih',
    description: 'Diže gradove sa infrastrukturom ispod cilja do cilja; prvo gdje rođeni najviše vrijede po evru (zaposlenost) i najveći zaostatak.',
    // Default kao SFRJ (~90): ispod toga AI i dalje gradi, ne staje na starom pragu 50 (REQ-SW-1121).
    threshold: { label: 'Cilj infrastrukture', value: 90, min: 5, max: 300 }
  },
  {
    key: 'births',
    label: 'Više rođenih',
    description: 'Ostatak ulaže gdje svaki evro najviše povećava privlačnost grada za rođene (infrastruktura i zaposlenost), najviše do zadatog nivoa.',
    threshold: { label: 'Najviše do nivoa', value: 130, min: 10, max: 500 }
  }
]);

const INFRASTRUCTURE_STYLES = Object.freeze({
  balanced: { label: 'Uravnotežen', hint: 'čuva i diže zaostale', budgetSharePercent: 75, goals: ['keep_level', 'raise_low'] },
  keeper: { label: 'Čuvar', hint: 'čuva nivo infrastrukture', budgetSharePercent: 30, goals: ['keep_level'] },
  builder: { label: 'Graditelj', hint: 'gradi za rast stanovništva', budgetSharePercent: 90, goals: ['keep_level', 'raise_low', 'births'] }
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
