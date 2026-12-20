import { SHARED_INTRO, PLAY_HQ, FULL_HQ } from './steps/homeSteps.js';
import { OVERVIEW_NAV } from './steps/overviewSteps.js';
import { PLAY_STATE, FULL_STATE, EDUCATION } from './steps/stateSteps.js';
import { MILITARY_PLAY, MILITARY_FULL, MILITARY_SHARED } from './steps/militarySteps.js';
import { DIPLOMACY, CLOSING } from './steps/diplomacySteps.js';

// Katalog first-play toura (REQ-SW-684). Pri dodavanju stranice u simulationNavigation.js
// dodaj data-tour anchor i korak u frontend/src/tutorial/steps/.

function matchesProfile(step, navProfile) {
  const profiles = step.profiles ?? 'any';
  if (profiles === 'any') return true;
  if (Array.isArray(profiles)) return profiles.includes(navProfile);
  return profiles === navProfile;
}

function resolveTutorialSteps(navProfile = 'play', { hasState = true } = {}) {
  const profile = navProfile === 'full' ? 'full' : 'play';
  const spectator = profile === 'play' && !hasState;
  const catalog = [
    ...SHARED_INTRO,
    ...(profile === 'play' ? PLAY_HQ : FULL_HQ),
    ...OVERVIEW_NAV,
    ...(spectator ? [] : profile === 'play' ? PLAY_STATE : FULL_STATE),
    ...EDUCATION,
    ...(spectator ? [] : profile === 'play' ? MILITARY_PLAY : MILITARY_FULL),
    ...MILITARY_SHARED,
    ...DIPLOMACY,
    ...CLOSING
  ];
  return catalog.filter((step) => matchesProfile(step, profile));
}

export { resolveTutorialSteps };
