import assert from 'node:assert/strict';
import test from 'node:test';
import { memberRightsRows } from '../../../frontend/src/utils/memberRightsUi.js';

// REQ-SW-722: ogranicenja KF prema svakoj clanici (doprinos, UN, vojska).
test('ogranicenja republike SFRJ: doprinos 95%, bez UN, bez vojske', () => {
  const rows = memberRightsRows({ contributionPercent: 95, unAllowed: false, armyAllowed: false, armyLimit: null, isUnMember: false });
  assert.deepEqual(rows.map((row) => row.short), ['doprinos 95%', 'UN zabranjen', 'vojska zabranjena', 'smjernice KF za univerzitete', 'spoljni poslovi: trgovina i nenapadanje']);
  assert.equal(rows[0].value, '95% bruto prihoda poteza');
  assert.equal(rows[0].tone, 'red');
  const limited = memberRightsRows({ contributionPercent: 10, unAllowed: true, armyAllowed: true, armyLimit: 500, isUnMember: true });
  assert.equal(limited[1].short, 'članica UN');
  assert.match(limited[2].short, /vojska do 500/);
  assert.deepEqual(memberRightsRows(null), []);
});
