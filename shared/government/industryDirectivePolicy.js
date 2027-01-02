import { clampNumber, createDirectivePolicy } from './ministryDirectiveCore.js';

// Mandat ministra industrije (REQ-SW-312): ciljevi, stilovi rada i normalizacija podesavanja.
const INDUSTRY_GOALS = Object.freeze([
  {
    key: 'keep_level',
    label: 'Čuvanje nivoa',
    description: 'Ulaže onoliko XP-a koliko treba da fabrika poslije poteza ne bude u padu nivoa (ni ovog ni sljedećeg poteza); prvo fabrike koje bi izgubile najviše radnih mjesta.'
  },
  {
    key: 'development',
    label: 'Razvojne kompanije',
    description: 'Otvara i diže razvojne kompanije samo za inženjere koji čekaju posao i čuva nivo kompanija u kojima rade; radi i kad nema slobodnih radnika.',
    threshold: { label: 'Povraćaj najviše (poteza)', value: 60, min: 5, max: 300 }
  },
  {
    key: 'employment',
    label: 'Zapošljavanje',
    description: 'Diže nivo fabrika u gradovima sa nezaposlenošću iznad praga, dok nova radna mjesta ne pokriju nezaposlene.',
    threshold: { label: 'Nezaposlenost od (%)', value: 5, min: 0, max: 60 }
  },
  {
    key: 'best_return',
    label: 'Najbolji povrat',
    description: 'Bira ulaganje sa najkraćim povraćajem (dodatni porez i profit po potezu prema cijeni).',
    threshold: { label: 'Povraćaj najviše (poteza)', value: 40, min: 5, max: 300 }
  },
  {
    key: 'finish_level',
    label: 'Završavanje nivoa',
    description: 'Dovršava fabrike kojima do sljedećeg nivoa fali malo XP-a.',
    threshold: { label: 'Fali najviše (% nivoa)', value: 25, min: 1, max: 100 }
  },
  {
    key: 'engineer_factories',
    label: 'Fabrike sa inženjerima',
    description: 'Po jedan nivo fabrikama sa inženjerima razvoja (jeftiniji XP) i produktivnosti (veći profit).'
  },
  {
    key: 'new_factory',
    label: 'Nova fabrika',
    description: 'Gradi najviše jednu fabriku po gradu u potezu, u gradovima sa visokom nezaposlenošću (prvo grad bez fabrike), kada je to jeftinije po radnom mjestu od dizanja nivoa.',
    threshold: { label: 'Nezaposlenost od (%)', value: 10, min: 1, max: 80 }
  }
]);

const INDUSTRY_STYLES = Object.freeze({
  balanced: { label: 'Uravnotežen', hint: 'čuva, zapošljava, gradi, isplativo', budgetSharePercent: 80, goals: ['keep_level', 'development', 'employment', 'new_factory', 'best_return', 'finish_level'] },
  keeper: { label: 'Čuvar', hint: 'čuva nivoe fabrika', budgetSharePercent: 30, goals: ['keep_level'] },
  employer: { label: 'Zapošljavač', hint: 'smanjuje nezaposlenost', budgetSharePercent: 90, goals: ['keep_level', 'development', 'employment', 'new_factory', 'finish_level'] },
  profiteer: { label: 'Profiter', hint: 'najveći prihod', budgetSharePercent: 90, goals: ['keep_level', 'development', 'best_return', 'finish_level'] }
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
