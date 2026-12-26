import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Šta kompanija razvija, na njenoj stranici (REQ-SW-1496, #1115).
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const CompanyDevelopmentDesk = load('components/companies/desk/CompanyDevelopmentDesk.jsx').default;
const CompanyMissionCard = load('components/companies/CompanyMissionCard.jsx').default;
const { formatCompanyCategories } = load('utils/companyUi.js');
const h = React.createElement;
const timeline = { turn: 5, month: 3, year: 1950, turnMonths: 3 };
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const project = (id, extra) => ({ id, status: 'active', projectType: 'family', category: 'tanks', modelName: 'T-54', roleLabel: 'Glavni borbeni', generation: 2, readyTurn: 9, ...extra });

test('odjeljak U razvoju prikazuje naziv, ulogu, vrstu projekta i generaciju, a završene projekte ne', () => {
  const html = text(renderInRouter(h(CompanyDevelopmentDesk, {
    timeline, projects: [project(1), project(2, { status: 'done', modelName: 'IS-3' }), project(3, { projectType: 'special', isForTender: true, modelName: 'Objekat 101' }), project(4, { projectType: 'process', modelName: 'T-34-85' })]
  })));
  assert.match(html, /U razvoju/);
  assert.match(html, /T-54 · Glavni borbeni/);
  assert.match(html, /Nova porodica/);
  assert.match(html, /Objekat 101 · Glavni borbeni.*Model za tender/);
  assert.match(html, /Jeftinija izrada/);
  assert.match(html, /2\./);
  assert.doesNotMatch(html, /IS-3/);
});

test('kompanija bez projekata to i kaže', () => {
  assert.match(text(renderInRouter(h(CompanyDevelopmentDesk, { projects: [], timeline }))), /Nema modela u razvoju/);
});

test('kartica misije prikazuje stvarne udjele i dodatnu kategoriju', () => {
  const mission = {
    title: 'Artiljerija', tilt: [], productMix: 'balanced',
    categories: [{ rank: 'primary', share: 0.55, category: 'artillery', positions: ['premium'] }, { rank: 'secondary', share: 0.2, category: 'pvo', positions: ['standard'] }, { rank: 'tertiary', share: 0.25, category: 'tanks', positions: ['standard'] }]
  };
  const html = text(renderInRouter(h(CompanyMissionCard, { mission })));
  assert.match(html, /Glavna kategorija \( ?55 ?% početnog kapaciteta\)/);
  assert.match(html, /Dodatna kategorija \( ?25 ?% početnog kapaciteta\)/);
  assert.equal(formatCompanyCategories({ primaryCategory: 'artillery', secondaryCategory: 'pvo', tertiaryCategory: 'tanks' }).split(' / ').length, 3);
});
