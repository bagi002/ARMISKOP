import test from 'node:test';
import assert from 'node:assert/strict';
import { INDUSTRY_DIRECTIVE_POLICY, planMinisterTuning, planMinistry, resolveTuning, summarizeLaborMarket } from '../../../shared/government/index.js';

const labor = (unemploymentPercent) => ({ residents: 100000, unemploymentPercent, shortagePercent: 0 });

test('REQ-SW-728: izmedju 5% i 10% nezaposlenosti Profiter prelazi u Zaposljavaca, infrastruktura po profilu', () => {
  const at = (percent, profile = 'economic') => resolveTuning(profile, labor(percent), 3).styles;
  assert.equal(at(5).industry, 'profiteer');
  assert.equal(at(5.1).industry, 'employer');
  assert.equal(at(7).industry, 'employer');
  assert.equal(at(7).infrastructure, 'builder');
  assert.equal(at(10).infrastructure, 'balanced');
  assert.equal(at(3).industry, 'keeper');
  assert.equal(at(7, 'balanced').industry, 'balanced');
});

test('REQ-SW-728: ekonomski AI na 7% otvara fabriku u gradu bez fabrike', () => {
  const posts = [{
    post: 'industry',
    options: [{
      key: 'industry.invest', label: 'Ulaganje', enabled: true, directiveMinistry: 'industry',
      params: INDUSTRY_DIRECTIVE_POLICY.normalize({ enabled: true, style: 'profiteer' })
    }]
  }];
  const factories = [1, 2, 3].map((id) => ({ id, name: `F${id}`, xp: 0, level: 3, engineerEffects: {}, xpPointCost: 200, decayReduction: 0 }));
  const base = { isOccupied: false, ownSharePercent: 100 };
  const cities = [
    { ...base, id: 1, name: 'Sa fabrikama', population: 20000, employed: 20000, unemployed: 0, jobCapacity: 20000, factories },
    { ...base, id: 2, name: 'Bez fabrike', population: 1500, employed: 0, unemployed: 1500, jobCapacity: 0, factories: [] }
  ];
  const market = summarizeLaborMarket(cities);
  assert.equal(Math.round(market.unemploymentPercent), 7);
  const { actions, notes } = planMinisterTuning({ posts, profile: 'economic', labor: market }, { tuneByProfile: true });
  const directive = actions[0].params;
  assert.equal(directive.style, 'employer');
  assert.ok(notes.some((note) => note.includes('umjerena')));
  // Ista kasa: Profiter dize postojecu fabriku, Zaposljavac prvo gradi u gradu bez posla.
  const opened = (params) => planMinistry('industry', { pot: 300000, cities }, params).actions
    .filter((action) => action.type === 'build' && action.cityId === 2).length;
  assert.equal(opened(directive), 1);
  assert.equal(opened(posts[0].options[0].params), 0);
});
