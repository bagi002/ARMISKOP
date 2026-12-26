import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

// REQ-SW-1213 (Issue #586): od kraja obrade do učitanog novog poteza kontrola poteza ne šalje još jedan potez.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const { MultiplayerProvider, useMultiplayer } = load('context/MultiplayerContext.jsx');
const TurnControl = load('components/shell/TurnControl.jsx').default;
const useSeatTurnRefresh = load('hooks/useSeatTurnRefresh.js').default;

// requestTurnRefresh javlja ponovni pokušaj preko window-a.
globalThis.dispatchEvent = (event) => document.dispatchEvent(event);

const PLAYERS = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }];
const STATUS = '/multiplayer/status';
const READY = '/multiplayer/ready';
const GAME = '/simulations/7';

function Screen({ turns }) {
  const multiplayer = useMultiplayer();
  const onAdvanced = React.useCallback((simulation) => turns.push(simulation.turnNumber), [turns]);
  useSeatTurnRefresh(7, multiplayer, onAdvanced);
  return multiplayer.isLoading ? null : React.createElement(TurnControl, { simulationId: 7, onAdvanced });
}

async function openGame(t, mode) {
  const players = mode === 'single_player' ? PLAYERS.slice(0, 1) : PLAYERS;
  const simulation = (turnNumber) => ({ data: { id: 7, name: 'Proba', mode, turnNumber, players, states: [{ id: 5, name: 'Srbija', playerId: 1 }], armies: [] } });
  const status = (turnNumber, readyIds = []) => ({
    turnNumber, processing: false, proposals: [], seat: { state: 'mine' }, players: players.map((player) => ({ ...player, ready: readyIds.includes(player.id) }))
  });
  localStorage.setItem('armiskop.multiplayer.seat.7', '1');
  const sent = [];
  const expected = [];
  const answer = holdFetch();
  const held = globalThis.fetch;
  globalThis.fetch = (url, options = {}) => {
    if (String(url).endsWith(READY)) {
      sent.push(options.method);
      expected.push(JSON.parse(options.body).expectedTurnNumber);
    }
    return held(url, options);
  };
  const turns = [];
  const view = await mount(React.createElement(MultiplayerProvider, { simulationId: 7 }, React.createElement(Screen, { turns })));
  t.after(() => view.unmount());
  await answer('GET', GAME, simulation(4));
  await answer('GET', STATUS, { data: status(4) });
  return { view, answer, simulation, status, sent, expected, turns, control: () => view.container.querySelector('.gs-turn-button') };
}

const finishTurn = async ({ answer, status }) => answer('POST', READY, { data: { executed: true, status: status(5) } });

async function pressEverything(game) {
  document.body.focus();
  document.activeElement.blur();
  await press('Enter');
  await press(' ');
  await click(game.control());
}

test('SP: dok se novi potez učitava ni dugme ni tastatura ne šalju još jedan, a poslije učitavanja šalju', async (t) => {
  const game = await openGame(t, 'single_player');
  await click(game.control());
  await finishTurn(game);
  await pressEverything(game);
  assert.deepEqual(game.sent, ['POST'], 'prije vlasništva');
  assert.match(game.control().textContent, /Učitavanje poteza/);
  await game.answer('GET', GAME, game.simulation(5));
  await pressEverything(game);
  assert.deepEqual([game.sent, game.turns], [['POST'], []], 'prije simulacije');
  await game.answer('GET', GAME, game.simulation(5));
  assert.deepEqual(game.turns, [5]);
  assert.match(game.control().textContent, /Završi potez/);
  await press('Enter');
  assert.deepEqual(game.sent, ['POST', 'POST']);
});

test('MP: spremnost za naredni potez se ne šalje prije nego što se on učita', async (t) => {
  const game = await openGame(t, 'multiplayer');
  await click(game.control());
  await finishTurn(game);
  await pressEverything(game);
  assert.deepEqual(game.sent, ['POST']);
  assert.match(game.control().textContent, /Učitavanje poteza/);
  await game.answer('GET', GAME, game.simulation(5));
  await game.answer('GET', GAME, game.simulation(5));
  await click(game.control());
  assert.deepEqual(game.sent, ['POST', 'POST']);
});

for (const mode of ['single_player', 'multiplayer']) {
  test(`${mode}: neuspjelo učitavanje nudi ponovni pokušaj i ne zaključava kontrolu`, async (t) => {
    const game = await openGame(t, mode);
    await click(game.control());
    await finishTurn(game);
    await game.answer('GET', GAME, game.simulation(5));
    await game.answer('GET', GAME, { message: 'Server je zauzet.' }, 500);
    const retry = findButton(game.view.container, 'Učitaj novi potez');
    assert.ok(retry, 'dugme poteza ponavlja učitavanje');
    assert.match(game.view.container.textContent, /nije učitan/);
    await click(retry);
    assert.match(game.control().textContent, /Učitavanje poteza/);
    await game.answer('GET', GAME, game.simulation(5));
    await game.answer('GET', GAME, game.simulation(5));
    assert.deepEqual([game.turns, game.sent], [[5], ['POST']]);
    await click(game.control());
    assert.deepEqual(game.sent, ['POST', 'POST']);
  });
}

test('učitavanje bez odgovora ističe, pa se može ponoviti', async (t) => {
  const game = await openGame(t, 'single_player');
  await click(game.control());
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await finishTurn(game);
  for (let step = 0; step < 2; step += 1) await React.act(async () => t.mock.timers.tick(30000));
  assert.ok(findButton(game.view.container, 'Učitaj novi potez'));
  document.activeElement.blur?.();
  await press('Enter');
  assert.deepEqual(game.sent, ['POST'], 'Enter ponavlja učitavanje, ne potez');
  assert.match(game.control().textContent, /Učitavanje poteza/);
});

test('potez koji je već odigran u drugom prozoru učitava se umjesto da se pošalje ponovo', async (t) => {
  const game = await openGame(t, 'single_player');
  await click(game.control());
  assert.deepEqual(game.expected, [4], 'potvrda nosi potez koji igrač vidi');
  await game.answer('POST', READY, { message: 'Potez 4 je vec obracunat.', code: 'turn_already_processed' }, 409);
  await game.answer('GET', STATUS, { data: game.status(5) });
  assert.match(game.control().textContent, /Učitavanje poteza/);
  assert.ok(!game.view.container.querySelector('.gs-turn-error'));
});

test('potez koji stigne tokom učitavanja ne ostavlja kontrolu zaključanu', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const game = await openGame(t, 'single_player');
  await click(game.control());
  await finishTurn(game);
  await game.answer('GET', GAME, game.simulation(5));
  await React.act(async () => t.mock.timers.tick(4000));
  await game.answer('GET', STATUS, { data: game.status(6) });
  await game.answer('GET', GAME, game.simulation(5));
  assert.match(game.control().textContent, /Učitavanje poteza/);
  await game.answer('GET', GAME, game.simulation(6));
  await game.answer('GET', GAME, game.simulation(6));
  assert.deepEqual(game.turns, [5, 6]);
  assert.match(game.control().textContent, /Završi potez/);
});
