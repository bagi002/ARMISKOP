import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  HARD_RELOAD_PATTERNS,
  STATUS_POLL_MS,
  describeSoftRefreshPath,
  textContainsHardReload
} from '../../../frontend/src/utils/softRefreshUi.js';
import { TURN_REFRESH_EVENT, requestTurnRefresh } from '../../../frontend/src/utils/multiplayerSeat.js';

// REQ-SW-619: MP/SP osvjezavanje bez punog reload-a; meki refetch tokovi ostaju povezani.

const FRONTEND = new URL('../../../frontend/src/', import.meta.url).pathname;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(jsx?|tsx?)$/.test(name)) out.push(path);
  }
  return out;
}

test('ugovor mekog osvjezavanja: poll 4 s i poznati koraci', () => {
  assert.equal(STATUS_POLL_MS, 4000);
  const path = describeSoftRefreshPath();
  assert.match(path.detect, /turnChanged/);
  assert.match(path.refresh, /useSeatTurnRefresh/);
  assert.match(path.remount, /contentKey/);
  assert.match(path.retry, /TURN_REFRESH_EVENT/);
  assert.equal(path.pollMs, 4000);
});

test('frontend nema hard-reload obrazaca (reload, assign, navigate(0), ...)', () => {
  const offenders = [];
  for (const file of walk(FRONTEND)) {
    const text = readFileSync(file, 'utf8');
    if (!textContainsHardReload(text)) continue;
    for (const pattern of HARD_RELOAD_PATTERNS) {
      if (text.includes(pattern)) offenders.push(`${file.replace(FRONTEND, '')}:${pattern}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('wiring: status poll, soft refresh, banner Osvezi odmah, remount sadrzaja', () => {
  const ctx = readFileSync(join(FRONTEND, 'hooks/useMultiplayerStatus.js'), 'utf8');
  assert.match(ctx, /STATUS_POLL_MS/);
  assert.match(ctx, /turnChanged/);
  assert.match(ctx, /acknowledgeTurn/);
  assert.match(ctx, /intervalMs: STATUS_POLL_MS/);

  const refresh = readFileSync(join(FRONTEND, 'hooks/useSeatTurnRefresh.js'), 'utf8');
  assert.match(refresh, /reloadOwnership/);
  assert.match(refresh, /fetchSimulationById/);
  assert.match(refresh, /acknowledgeTurn/);
  assert.match(refresh, /TURN_REFRESH_EVENT/);
  assert.ok(!textContainsHardReload(refresh));

  const shell = readFileSync(join(FRONTEND, 'components/shell/GameShell.jsx'), 'utf8');
  assert.match(shell, /useTurnFlow/);
  assert.match(shell, /key=\{turnFlow\.contentKey\}/);
  const flow = readFileSync(join(FRONTEND, 'hooks/useTurnFlow.js'), 'utf8');
  assert.match(flow, /useSeatTurnRefresh/);
  assert.match(flow, /setContentKey/);

  const bar = readFileSync(join(FRONTEND, 'components/multiplayer/MultiplayerBar.jsx'), 'utf8');
  assert.match(bar, /requestTurnRefresh/);
  assert.match(bar, /Osvježi odmah/);
  assert.match(bar, /turnChanged/);

  const ready = readFileSync(join(FRONTEND, 'hooks/useReadyToggle.js'), 'utf8');
  assert.match(ready, /setStatus\(result\.status\)/);
});

test('requestTurnRefresh salje isti dogadjaj koji slusa useSeatTurnRefresh', () => {
  assert.equal(TURN_REFRESH_EVENT, 'armiskop:turn-refresh');
  const target = new EventTarget();
  const previous = globalThis.dispatchEvent;
  globalThis.dispatchEvent = (event) => target.dispatchEvent(event);
  let seen = 0;
  target.addEventListener(TURN_REFRESH_EVENT, () => {
    seen += 1;
  });
  requestTurnRefresh();
  globalThis.dispatchEvent = previous;
  assert.equal(seen, 1);
});
