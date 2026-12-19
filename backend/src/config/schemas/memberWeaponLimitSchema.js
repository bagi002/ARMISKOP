import { WEAPON_LIMIT_CATEGORIES } from '../../../../shared/confederation/weaponLimitPolicy.js';

// Limiti po tipu naoruzanja (REQ-SW-754): JSON { kategorija: broj | null }, NULL = KF nije zadala limite.
// Zateceno stanje: clanice Balkan 1960 partija sa limitom vojnika dobijaju limit jednak naoruzanju koje vec imaju,
// pa svaki dalji tip moraju ispregovarati. Ostale partije ostaju bez limita po tipu.
// Issue #327: scenario je preimenovan u Balkan 1950; popravka prepoznaje i staro i novo ime, a id markera ostaje isti.
const REPAIR_ID = 'confederation-weapon-limits-balkan-1960-v1';
const MAP_NAMES = ['balkan 1960', 'balkan-1960', 'balkan 1950', 'balkan-1950', 'balkanika']; // Issue #618

async function ensureMemberWeaponLimitSchema(run, all) {
  const columns = await all('PRAGMA table_info(simulation_confederation_members);');
  if (!columns.some((entry) => entry.name === 'weapon_limits')) {
    await run('ALTER TABLE simulation_confederation_members ADD COLUMN weapon_limits TEXT;');
  }
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [REPAIR_ID]);
  if (marker) return;
  const members = await all(
    `SELECT m.simulation_id, m.member_state_id FROM simulation_confederation_members m
       INNER JOIN simulations s ON s.id = m.simulation_id
      WHERE LOWER(s.map_name) IN (${MAP_NAMES.map(() => '?').join(', ')}) AND m.army_allowed = 1 AND m.army_limit IS NOT NULL AND m.weapon_limits IS NULL;`,
    MAP_NAMES
  );
  const repaired = [];
  for (const member of members) {
    const rows = await all(
      `SELECT w.category, SUM(w.quantity) AS quantity FROM simulation_army_weapon_stacks w
         INNER JOIN simulation_armies a ON a.id = w.army_id
        WHERE a.simulation_id = ? AND a.state_id = ? GROUP BY w.category;`,
      [member.simulation_id, member.member_state_id]
    );
    const held = new Map(rows.map((row) => [row.category, Number(row.quantity) || 0]));
    const limits = Object.fromEntries(WEAPON_LIMIT_CATEGORIES.map(({ category }) => [category, held.get(category) ?? 0]));
    await run('UPDATE simulation_confederation_members SET weapon_limits = ? WHERE simulation_id = ? AND member_state_id = ?;',
      [JSON.stringify(limits), member.simulation_id, member.member_state_id]);
    repaired.push({ simulationId: Number(member.simulation_id), stateId: Number(member.member_state_id), limits });
  }
  await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [REPAIR_ID, JSON.stringify({ repaired })]);
}

export { ensureMemberWeaponLimitSchema };
