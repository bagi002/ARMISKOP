import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { describePotCard } from '../../../frontend/src/utils/stateMoneyStreamUi.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Detalj kase Industrija u konfederaciji (REQ-SW-1550, #1168).
const row = { key: 'industry', label: 'Industrija', balance: 100, mandatory: 0, share: 20, currentIncome: 0, previewIncome: null, minimumShare: 0 };
const current = { total: 283733, federal: 15961, members: 0, missing: 267772, missingFactories: 3 };
const ministerForecast = { items: [], factoryKeep: 283733, confederationKeep: { ...current, byShare: [], passiveMembers: ['Crna Gora'] } };

test('detalj kase navodi ukupno, obje strane, manjak i članice čiji se dio ne procjenjuje', () => {
  const { BudgetPotDetail } = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/state/economy/StateMoneyInspector.jsx', import.meta.url)));
  const pot = describePotCard(row, ministerForecast);
  const markup = renderInRouter(React.createElement(BudgetPotDetail, { pot, canEdit: false }));
  for (const text of ['Treba ukupno', 'Plaća konfederacija', 'Očekuje se od republika', 'Fali', 'Republike ne pokrivaju ništa', 'Crna Gora', 'ne može se procijeniti']) {
    assert.ok(markup.includes(text), text);
  }
  assert.ok(!markup.includes('Čuvanje nivoa fabrika po potezu'));
});
