import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import {
  acceptTutorial,
  completeTutorial,
  declineTutorial,
  readProgress,
  shouldOfferTutorial,
  skipTutorial
} from '../../../frontend/src/tutorial/tutorialProgressUi.js';
import { resolveTutorialSteps } from '../../../frontend/src/tutorial/tutorialSteps.js';
import { TOUR, tourSelector } from '../../../frontend/src/tutorial/tutorialTargets.js';

describe('tutorial progress (REQ-SW-682)', () => {
  beforeEach(() => {
    globalThis.localStorage = {
      store: Object.create(null),
      getItem(key) { return this.store[key] ?? null; },
      setItem(key, value) { this.store[key] = String(value); },
      removeItem(key) { delete this.store[key]; }
    };
  });

  it('offers tutorial when there is no progress', () => {
    assert.equal(shouldOfferTutorial('42'), true);
  });

  it('stops offering after decline/complete/skip', () => {
    declineTutorial('42');
    assert.equal(shouldOfferTutorial('42'), false);
    assert.equal(readProgress('42').status, 'declined');

    acceptTutorial('7', 'welcome');
    completeTutorial('7');
    assert.equal(shouldOfferTutorial('7'), false);

    skipTutorial('9');
    assert.equal(shouldOfferTutorial('9'), false);
  });
});

describe('tutorial steps (REQ-SW-684)', () => {
  it('builds play and full catalogs with unique ids and targets', () => {
    const play = resolveTutorialSteps('play');
    const full = resolveTutorialSteps('full');
    assert.ok(play.length >= 20);
    assert.ok(full.length >= 20);
    assert.ok(play.some((step) => step.id === 'nav-my-state'));
    assert.ok(!play.some((step) => step.id === 'nav-factories'));
    assert.ok(full.some((step) => step.id === 'nav-factories'));
    assert.ok(!full.some((step) => step.id === 'nav-my-state'));
    const ids = new Set(play.map((step) => step.id));
    assert.equal(ids.size, play.length);
  });

  it('exposes stable data-tour selectors', () => {
    assert.equal(tourSelector(TOUR.hud), '[data-tour="hud"]');
    assert.equal(tourSelector(TOUR.nav('map')), '[data-tour="nav-map"]');
  });
});
