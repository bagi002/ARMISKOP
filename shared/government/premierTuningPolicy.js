import { DEFENSE_PARAM_LABELS } from '../military/defenseOptions.js';
import { resolvePostLabel } from './governmentCatalog.js';
import {
  applyInfrastructureTargets, resolveInfrastructureTargets, summarizeInfrastructureLevels
} from './infrastructureTuningPolicy.js';
import {
  DEFAULT_LABOR_MODERATE_PERCENT, DEFAULT_LABOR_SLACK_PERCENT, DEFAULT_LABOR_TIGHT_PERCENT, isLaborSlack, isLaborTight, laborZeroUnemployment
} from './laborMarketPolicy.js';
import { MINISTRY_DIRECTIVES } from './ministryDirectiveRegistry.js';
import { resolveProfileLabel } from './strategyProfiles.js';

// Premijer podesava mandate ministara po profilu (REQ-SW-416, REQ-SW-1121, REQ-SW-713, REQ-SW-715): stil ulaganja ministara i parametri odbrane.
const PROFILE_TUNING = Object.freeze({
  balanced: {
    styles: { industry: 'balanced', infrastructure: 'balanced', education: 'balanced' },
    params: { 'defense.airBases': { onlyAtWar: true }, 'defense.createArmy': { maxArmies: 4 } }
  },
  // Industrija i infrastruktura rade u ratu (ne keeper) da se ne ugusi proizvodnja (REQ-SW-545).
  militaristic: {
    styles: { industry: 'profiteer', infrastructure: 'balanced', education: 'keeper' },
    params: { 'defense.airBases': { onlyAtWar: false }, 'defense.createArmy': { maxArmies: 6 } }
  },
  // Ekonomski profil razvija i univerzitete (inzenjeri dizu fabrike), samo uz manju tezinu budzeta (REQ-SW-715).
  economic: {
    styles: { industry: 'profiteer', infrastructure: 'builder', education: 'balanced' },
    params: { 'defense.airBases': { onlyAtWar: true }, 'defense.createArmy': { maxArmies: 3 } }
  },
  developmental: {
    styles: { industry: 'employer', infrastructure: 'builder', education: 'developer' },
    params: { 'defense.airBases': { onlyAtWar: true }, 'defense.createArmy': { maxArmies: 3 } }
  }
});

// Strogo iznad 5%: na samom pragu cilja "Zaposljavanje" ministar industrije trziste jos smatra zategnutim.
function isModerateSlack(labor) {
  return isLaborSlack(labor, 0) && !isLaborTight(labor, DEFAULT_LABOR_MODERATE_PERCENT) && !isLaborSlack(labor, DEFAULT_LABOR_SLACK_PERCENT);
}

// Pri zategnutom trzistu rada: industrija cuva nivoe, obrazovanje jaca diplomce / racionalizaciju.
// Nezaposlenost 0% = najjaci signal (REQ-SW-553): obrazovanje na Razvoj, industrija Cuvar.
// Pri labavom trzistu (visoka nezaposlenost): industrija Zaposljavac, a infrastruktura najvise Uravnotezena
// (Graditelj se ublazava, nikad Cuvar - REQ-SW-715 zamjenjuje Cuvara iz REQ-SW-713; odnos kasa odmjerava premijer).
// Umjerena nezaposlenost (iznad 5%, ispod 10%): samo Profiter prelazi u Zaposljavaca, jer jedini nema ciljeve zaposljavanja
// ni nove fabrike, pa gradovi bez fabrike ostaju bez posla; infrastruktura ostaje po profilu (REQ-SW-728).
// Drzava bez univerziteta ne drzi obrazovanje na Cuvaru: prvi univerzitet mora nastati (REQ-SW-715).
function resolveTuning(profile, labor, universities = null) {
  const base = PROFILE_TUNING[profile] ?? PROFILE_TUNING.balanced;
  let styles = { ...base.styles };
  if (isLaborTight(labor, DEFAULT_LABOR_TIGHT_PERCENT)) {
    styles = { ...styles, industry: 'keeper', education: 'developer' };
  } else if (isLaborSlack(labor, DEFAULT_LABOR_SLACK_PERCENT)) {
    styles = { ...styles, industry: 'employer', infrastructure: styles.infrastructure === 'builder' ? 'balanced' : styles.infrastructure };
  } else if (isModerateSlack(labor) && styles.industry === 'profiteer') {
    styles = { ...styles, industry: 'employer' };
  }
  if (universities === 0 && styles.education === 'keeper') styles = { ...styles, education: 'balanced' };
  // Razvojne kompanije zapošljavaju inženjere koji čekaju, pa rade i kad nema slobodnih radnika (REQ-SW-1639).
  const extraGoals = styles.industry === 'keeper' ? { industry: ['development'] } : {};
  return { styles, params: base.params, extraGoals };
}

function withExtraGoals(params, keys = []) {
  if (!keys.length) return params;
  return { ...params, goals: (params.goals ?? []).map((goal) => (keys.includes(goal.key) ? { ...goal, enabled: true } : goal)) };
}

const enabledGoalKeys = (params) => (params.goals ?? []).filter((goal) => goal.enabled).map((goal) => goal.key).join(',');

function goalThresholdsKey(params) {
  return JSON.stringify((params.goals ?? []).map((goal) => [goal.key, goal.threshold]));
}

// Ogranicenja ulaganja (max*) ispod podrazumijevanih premijer podize, da ministar ne gomila novac.
function liftCaps(params, defaults) {
  const lifted = Object.entries(defaults)
    .filter(([key, value]) => key.startsWith('max') && typeof value === 'number' && value > 0)
    .filter(([key, value]) => Number(params[key]) > 0 && Number(params[key]) < value);
  return { params: { ...params, ...Object.fromEntries(lifted) }, changed: lifted.length > 0 };
}

function tuneInfrastructureParams(params, policy, style, infrastructure) {
  const styled = policy.applyStyle(params, style);
  const caps = liftCaps(styled, policy.defaultDirective());
  const levels = infrastructure?.count
    ? infrastructure
    : summarizeInfrastructureLevels([]);
  const targets = resolveInfrastructureTargets(levels, style);
  const applied = applyInfrastructureTargets(caps.params, targets);
  const next = applied.params;
  const changed = caps.changed || applied.changed;
  const sameStyle = params.style === style && params.budgetSharePercent === next.budgetSharePercent;
  if (!changed && sameStyle && enabledGoalKeys(params) === enabledGoalKeys(next) && goalThresholdsKey(params) === goalThresholdsKey(next)) {
    return null;
  }
  const extras = [
    caps.changed ? 'podignuta ograničenja ulaganja' : null,
    applied.changed && targets
      ? `ciljevi po stanju gradova (raise_low ${targets.raise_low}, births ${targets.births})`
      : null
  ].filter(Boolean);
  return {
    params: next,
    what: `stil "${policy.styles[style]?.label ?? style}"${extras.length ? `, ${extras.join(', ')}` : ''}`
  };
}

function tuneOption(option, tuning, infrastructure) {
  if (option.directiveMinistry) {
    const style = tuning.styles[option.directiveMinistry];
    if (!style) return null;
    const policy = MINISTRY_DIRECTIVES[option.directiveMinistry].policy;
    if (option.directiveMinistry === 'infrastructure') {
      return tuneInfrastructureParams(option.params, policy, style, infrastructure);
    }
    const styled = withExtraGoals(policy.applyStyle(option.params, style), tuning.extraGoals?.[option.directiveMinistry]);
    const { params, changed } = liftCaps(styled, policy.defaultDirective());
    const sameStyle = option.params.style === style && option.params.budgetSharePercent === params.budgetSharePercent;
    if (!changed && sameStyle && enabledGoalKeys(option.params) === enabledGoalKeys(params)) return null;
    return { params, what: `stil "${policy.styles[style]?.label ?? style}"${changed ? ', podignuta ograničenja ulaganja' : ''}` };
  }
  const wanted = tuning.params[option.key];
  if (!wanted || Object.entries(wanted).every(([key, value]) => option.params[key] === value)) return null;
  const what = Object.entries(wanted).map(([key, value]) => `${DEFENSE_PARAM_LABELS[key] ?? key}: ${value === true ? 'da' : value === false ? 'ne' : value}`);
  return { params: { ...option.params, ...wanted }, what: what.join(', ') };
}

// posts: [{ post, options: [...] }]; labor; infrastructure: summarizeInfrastructureLevels ili null; universities: broj ili null.
// Vraca { actions: [{ post, optionKey, enabled?, params?, reason }], notes }.
function planMinisterTuning({ posts, profile, labor = null, infrastructure = null, universities = null }, params) {
  const tuning = resolveTuning(profile, labor, universities);
  const tight = isLaborTight(labor, DEFAULT_LABOR_TIGHT_PERCENT);
  const slack = !tight && isLaborSlack(labor, DEFAULT_LABOR_SLACK_PERCENT);
  const levels = infrastructure?.count ? infrastructure : null;
  const infraTargets = levels
    ? resolveInfrastructureTargets(levels, tuning.styles.infrastructure)
    : null;
  const actions = [];
  // Ne pali AI opcije ministara automatski (REQ-SW-566): premijer samo podesava
  // parametre vec ukljucenih opcija; ukljucivanje radi GM/igrac rucno.
  posts.forEach(({ post, options }) => {
    options.forEach((option) => {
      if (!option.enabled) return;
      if (!params.tuneByProfile) return;
      const tuned = tuneOption(option, tuning, levels);
      if (!tuned) return;
      actions.push({
        post,
        optionKey: option.key,
        params: tuned.params,
        reason: `${resolvePostLabel(post)}, ${option.label}: ${tuned.what}`
      });
    });
  });
  const zeroJobless = laborZeroUnemployment(labor);
  const notes = posts.length
    ? [
      `Profil ${resolveProfileLabel(profile)}; ministri kojima premijer smije mijenjati mandat: ${posts.length}.`,
      ...(zeroJobless
        ? [`Nezaposlenost ${labor.unemploymentPercent.toFixed(2)}% (do 0,5%): najjači signal — industrija → Čuvar, obrazovanje → Razvoj (univerziteti + racionalizacija).`]
        : tight
          ? ['Tržište rada zategnuto: industrija → Čuvar, obrazovanje → Razvoj (više univerziteta / racionalizacija).']
          : slack
            ? [`Nezaposlenost ${labor.unemploymentPercent.toFixed(1)}% (labavo tržište): industrija → Zapošljavač, infrastruktura najviše Uravnotežena.`]
            : isModerateSlack(labor) && tuning.styles.industry === 'employer'
              ? [`Nezaposlenost ${labor.unemploymentPercent.toFixed(1)}% (umjerena): industrija → Zapošljavač.`]
              : []),
      ...(infraTargets
        ? [`Infrastruktura po obrascu: prosjek ${levels.avg.toFixed(1)}, cilj raise_low ${infraTargets.raise_low}, births ${infraTargets.births}.`]
        : []),
      ...(universities === 0 ? ['Država nema univerzitet: obrazovanje ne ostaje na Čuvaru dok prvi ne nastane.'] : [])
    ]
    : ['GM nije dozvolio premijeru da mijenja mandat nijednog ministra.'];
  return { actions, notes };
}

export { PROFILE_TUNING, planMinisterTuning, resolveTuning };
