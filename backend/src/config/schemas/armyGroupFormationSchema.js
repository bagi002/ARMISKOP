// Rezervni sastav grupe (REQ-SW-268): formation_status = reserve | entering | leaving, NULL = aktivna.
// Ljudstvo jedinice (REQ-SW-317): unit_type (NULL = bez tipa, npr. Rezerva), personnel, auto_refill.
const GROUP_COLUMNS = [
  ['formation_status', 'TEXT'],
  ['formation_ready_turn', 'INTEGER'],
  ['unit_type', 'TEXT'],
  ['personnel', 'INTEGER NOT NULL DEFAULT 0 CHECK (personnel >= 0)'],
  ['auto_refill', 'INTEGER NOT NULL DEFAULT 0'],
  // Sablon naziva (REQ-SW-327, REQ-SW-329): postojece grupe pri uvodjenju kolone ostaju rucne.
  ['name_is_auto', 'INTEGER NOT NULL DEFAULT 0'],
  ['name_ordinal', 'INTEGER'],
  // Vid vojske (REQ-SW-470): ground | air | navy, NULL = obicna grupa.
  ['branch_kind', 'TEXT'],
  // Elitnost jedinice (REQ-SW-489): 1 Redovna .. 4 Gardijska.
  ['elite_level', 'INTEGER NOT NULL DEFAULT 1'],
  // Prostor koji formacija drzi (REQ-SW-1377): JSON [[x, y], ...] u koordinatama mape, NULL = nije zadat.
  ['map_area', 'TEXT']
];

// Postojeci holdinzi na vrhu vojske sa nazivom vida postaju vidovi pri uvodjenju kolone.
async function markExistingBranches(run) {
  await run(`UPDATE simulation_army_groups SET branch_kind = 'ground', name_is_auto = 0
    WHERE group_type = 'holding' AND parent_group_id IS NULL AND is_default = 0 AND UPPER(TRIM(name)) IN ('KOV', 'KOPNENA VOJSKA');`);
  await run(`UPDATE simulation_army_groups SET branch_kind = 'air', name_is_auto = 0
    WHERE group_type = 'holding' AND parent_group_id IS NULL AND is_default = 0
      AND UPPER(REPLACE(name, ' ', '')) IN ('RVIPVO', 'RV', 'PVO', 'RATNOVAZDUHOPLOVSTVOIPVO');`);
  await run(`UPDATE simulation_army_groups SET branch_kind = 'navy', name_is_auto = 0
    WHERE group_type = 'holding' AND parent_group_id IS NULL AND is_default = 0 AND UPPER(TRIM(name)) IN ('RM', 'RATNA MORNARICA');`);
}

// Automatski nazivi avijacije i helikoptera po starom sablonu dobijaju vazduhoplovne nivoe (REQ-SW-513),
// a divizije i armije opsti naziv bez roda (REQ-SW-1499).
const AIR_NAME_RENAMES = [
  ['vazduhoplovni bataljon', 'vazduhoplovna eskadrila'],
  ['helikopterski bataljon', 'helikopterska eskadrila'],
  ['vazduhoplovna brigada', 'vazduhoplovni puk'],
  ['helikopterska brigada', 'helikopterski puk'],
  ['helikopterska divizija', 'vazduhoplovna divizija'],
  ['mješovita vazduhoplovna divizija', 'vazduhoplovna divizija'],
  ['helikopterska armija', 'vazduhoplovna armija'],
  ['vazduhoplovni korpus', 'vazduhoplovna armija'],
  ['helikopterski korpus', 'vazduhoplovna armija'],
  ['mješoviti vazduhoplovni korpus', 'vazduhoplovna armija']
];

async function renameAutoAirFormations(run) {
  for (const [from, to] of AIR_NAME_RENAMES) {
    await run(
      `UPDATE simulation_army_groups SET name = SUBSTR(name, 1, LENGTH(name) - ?) || ?
       WHERE name_is_auto = 1 AND name LIKE ?;`,
      [from.length, to, `%. ${from}`]
    );
  }
}

async function ensureArmyGroupFormationColumns(run, groupColumns) {
  for (const [columnName, columnType] of GROUP_COLUMNS) {
    if (!groupColumns.some((column) => column.name === columnName)) {
      await run(`ALTER TABLE simulation_army_groups ADD COLUMN ${columnName} ${columnType};`);
      if (columnName === 'branch_kind') await markExistingBranches(run);
    }
  }
  await renameAutoAirFormations(run);
}

export { ensureArmyGroupFormationColumns };
