import { DEFENSE_PARAM_LABELS } from '../military/defenseOptions.js';
import { resolvePostLabel } from './governmentCatalog.js';
import { MINISTRY_DIRECTIVES } from './ministryDirectiveRegistry.js';
import { resolveProfileLabel } from './strategyProfiles.js';

// Premijer podesava mandate ministara po profilu (REQ-SW-416): stil ulaganja ministara i parametri odbrane.
const PROFILE_TUNING = Object.freeze({
  balanced: {
    styles: { industry: 'balanced', infrastructure: 'balanced', education: 'balanced' },
    params: { 'defense.airBases': { onlyAtWar: true }, 'defense.createArmy': { maxArmies: 4 } }
  },
  militaristic: {
    styles: { industry: 'keeper', infrastructure: 'keeper', education: 'keeper' },
    params: { 'defense.airBases': { onlyAtWar: false }, 'defense.createArmy': { maxArmies: 6 } }
  },
  economic: {
    styles: { industry: 'profiteer', infrastructure: 'builder', education: 'keeper' },
    params: { 'defense.airBases': { onlyAtWar: true }, 'defense.createArmy': { maxArmies: 3 } }
  },
  developmental: {
    styles: { industry: 'employer', infrastructure: 'builder', education: 'developer' },
    params: { 'defense.airBases': { onlyAtWar: true }, 'defense.createArmy': { maxArmies: 3 } }
  }
});

const enabledGoalKeys = (params) => (params.goals ?? []).filter((goal) => goal.enabled).map((goal) => goal.key).join(',');

// Ogranicenja ulaganja (max*) ispod podrazumijevanih premijer podize, da ministar ne gomila novac koji ne smije da potrosi.
function liftCaps(params, defaults) {
  const lifted = Object.entries(defaults)
    .filter(([key, value]) => key.startsWith('max') && typeof value === 'number' && value > 0)
    .filter(([key, value]) => Number(params[key]) > 0 && Number(params[key]) < value);
  return { params: { ...params, ...Object.fromEntries(lifted) }, changed: lifted.length > 0 };
}

// Isti stil se ponovo primjenjuje kada se njegovi ciljevi razlikuju od sacuvanih (npr. stil dobio novi cilj).
function tuneOption(option, tuning) {
  if (option.directiveMinistry) {
    const style = tuning.styles[option.directiveMinistry];
    if (!style) return null;
    const policy = MINISTRY_DIRECTIVES[option.directiveMinistry].policy;
    const { params, changed } = liftCaps(policy.applyStyle(option.params, style), policy.defaultDirective());
    const sameStyle = option.params.style === style && option.params.budgetSharePercent === params.budgetSharePercent;
    if (!changed && sameStyle && enabledGoalKeys(option.params) === enabledGoalKeys(params)) return null;
    return { params, what: `stil "${policy.styles[style]?.label ?? style}"${changed ? ', podignuta ogranicenja ulaganja' : ''}` };
  }
  const wanted = tuning.params[option.key];
  if (!wanted || Object.entries(wanted).every(([key, value]) => option.params[key] === value)) return null;
  const what = Object.entries(wanted).map(([key, value]) => `${DEFENSE_PARAM_LABELS[key] ?? key}: ${value === true ? 'da' : value === false ? 'ne' : value}`);
  return { params: { ...option.params, ...wanted }, what: what.join(', ') };
}

// posts: [{ post, options: [{ key, label, enabled, params, needsConfirmation, directiveMinistry }] }] - samo ministri
// kojima premijer smije mijenjati mandat. Vraca { actions: [{ post, optionKey, enabled?, params?, reason }], notes }.
function planMinisterTuning({ posts, profile }, params) {
  const tuning = PROFILE_TUNING[profile] ?? PROFILE_TUNING.balanced;
  const actions = [];
  posts.forEach(({ post, options }) => {
    options.forEach((option) => {
      const change = {};
      const parts = [];
      if (params.enableOptions && !option.enabled && !option.needsConfirmation) {
        change.enabled = true;
        parts.push('ukljucena');
      }
      const tuned = params.tuneByProfile ? tuneOption(option, tuning) : null;
      if (tuned) {
        change.params = tuned.params;
        parts.push(tuned.what);
      }
      if (!parts.length) return;
      actions.push({ post, optionKey: option.key, ...change, reason: `${resolvePostLabel(post)}, ${option.label}: ${parts.join('; ')}` });
    });
  });
  const notes = posts.length
    ? [`Profil ${resolveProfileLabel(profile)}; ministri kojima premijer smije mijenjati mandat: ${posts.length}.`]
    : ['GM nije dozvolio premijeru da mijenja mandat nijednog ministra.'];
  return { actions, notes };
}

export { PROFILE_TUNING, planMinisterTuning };
