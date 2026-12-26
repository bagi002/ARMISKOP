import assert from 'node:assert/strict';
import test from 'node:test';
import { isLocalLanRequest, listLanJoinHosts } from '../../src/routes/lanJoinInfo.js';

test('adrese fizičke mreže imaju prednost i ne ponavljaju se', () => {
  const entry = (address, internal = false) => ({ address, internal });
  assert.deepEqual(listLanJoinHosts({
    docker0: [entry('172.17.0.1')],
    loopback: [entry('127.0.0.1', true), entry('::1', true)],
    wireless: [entry('192.168.1.45'), entry('fe80::1')],
    ethernet: [entry('10.1.0.21'), entry('192.168.1.45'), entry('8.8.8.8')]
  }), ['192.168.1.45', '10.1.0.21', '172.17.0.1']);
});

test('adresu može zatražiti samo lokalni klijent domaćina', () => {
  const check = (remoteAddress, hostname, origin) => isLocalLanRequest({ socket: { remoteAddress }, hostname, headers: { origin } });
  assert.equal(check('::ffff:127.0.0.1', 'localhost', 'http://localhost:5173'), true);
  assert.equal(check('::1', '[::1]'), true);
  assert.equal(check('127.0.0.1', 'localhost', 'http://192.168.2.10:5173'), false);
  assert.equal(check('192.168.1.20', 'localhost'), false);
  assert.equal(check('::1', 'primjer.test'), false);
  assert.equal(check('::1', 'localhost', 'null'), false);
});
