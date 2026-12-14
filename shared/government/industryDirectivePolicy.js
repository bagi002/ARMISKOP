import { clampNumber, createDirectivePolicy } from './ministryDirectiveCore.js';

// Mandat ministra industrije (REQ-SW-312): ciljevi, stilovi rada i normalizacija podesavanja.
const INDUSTRY_GOALS = Object.freeze([
  {
    key: 'keep_level',
    label: 'Cuvanje nivoa',
    description: 'Ulaze onoliko XP-a koliko treba da fabrika posle poteza ne bude u padu nivoa (ni ovog ni sledeceg poteza); prvo fabrike koje bi izgubile najvise radnih mesta.'
  },
  {
    key: 'employment',
    label: 'Zaposljavanje',
    description: 'Dize nivo fabrika u gradovima sa nezaposlenoscu iznad praga, dok nova radna mesta ne pokriju nezaposlene.',
    threshold: { label: 'Nezaposlenost od (%)', value: 5, min: 0, max: 60 }
  },
  {
    key: 'best_return',
    label: 'Najbolji povrat',
    description: 'Bira ulaganje sa najkracim povracajem (dodatni porez i profit po potezu prema ceni).',
    threshold: { label: 'Povracaj najvise (poteza)', value: 40, min: 5, max: 300 }
  },
  {
    key: 'finish_level',
    label: 'Zavrsavanje nivoa',
    description: 'Dovrsava fabrike kojima do sledeceg nivoa fali malo XP-a.',
    threshold: { label: 'Fali najvise (% nivoa)', value: 25, min: 1, max: 100 }
  },
  {
    key: 'engineer_factories',
    label: 'Fabrike sa inzenjerima',
    description: 'Po jedan nivo fabrikama sa inzenjerima razvoja (jeftiniji XP) i produktivnosti (veci profit).'
  },
  {
    key: 'new_factory',
    label: 'Nova fabrika',
    description: 'Gradi najvise jednu fabriku po gradu u potezu, u gradovima sa visokom nezaposlenoscu (prvo grad bez fabrike), kada je to jeftinije po radnom mestu od dizanja nivoa.',
    threshold: { label: 'Nezaposlenost od (%)', value: 10, min: 1, max: 80 }
  }
]);

const INDUSTRY_STYLES = Object.freeze({
  balanced: { label: 'Uravnotezen', hint: 'cuva, zaposljava, gradi, isplativo', budgetSharePercent: 80, goals: ['keep_level', 'employment', 'new_factory', 'best_return', 'finish_level'] },
  keeper: { label: 'Cuvar', hint: 'cuva nivoe fabrika', budgetSharePercent: 30, goals: ['keep_level'] },
  employer: { label: 'Zaposljavac', hint: 'smanjuje nezaposlenost', budgetSharePercent: 90, goals: ['keep_level', 'employment', 'new_factory', 'finish_level'] },
  profiteer: { label: 'Profiter', hint: 'najveci prihod', budgetSharePercent: 90, goals: ['keep_level', 'best_return', 'finish_level'] }
});

function prioritizeIndustryGoals(goals) {
  const index = goals.findIndex((goal) => goal.key === 'keep_level' && goal.enabled);
  return index > 0 ? [goals[index], ...goals.slice(0, index), ...goals.slice(index + 1)] : goals;
}

const INDUSTRY_DIRECTIVE_POLICY = createDirectivePolicy({
  goals: INDUSTRY_GOALS,
  styles: INDUSTRY_STYLES,
  defaultStyle: 'balanced',
  defaults: { maxPerFactory: 150000, maxNewFactoryCost: 150000 },
  normalizeExtra: (source, base) => ({
    maxPerFactory: clampNumber(source.maxPerFactory, 0, 1e12, base.maxPerFactory),
    maxNewFactoryCost: clampNumber(source.maxNewFactoryCost, 0, 1e12, base.maxNewFactoryCost)
  })
});

const findIndustryGoal = INDUSTRY_DIRECTIVE_POLICY.findGoal;
const applyIndustryStyle = INDUSTRY_DIRECTIVE_POLICY.applyStyle;
const defaultIndustryDirective = INDUSTRY_DIRECTIVE_POLICY.defaultDirective;
const normalizeIndustryDirective = INDUSTRY_DIRECTIVE_POLICY.normalize;

export {
  INDUSTRY_DIRECTIVE_POLICY,
  INDUSTRY_GOALS,
  INDUSTRY_STYLES,
  applyIndustryStyle,
  defaultIndustryDirective,
  findIndustryGoal,
  normalizeIndustryDirective,
  prioritizeIndustryGoals
};
