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
  ['name_ordinal', 'INTEGER']
];

async function ensureArmyGroupFormationColumns(run, groupColumns) {
  for (const [columnName, columnType] of GROUP_COLUMNS) {
    if (!groupColumns.some((column) => column.name === columnName)) {
      await run(`ALTER TABLE simulation_army_groups ADD COLUMN ${columnName} ${columnType};`);
    }
  }
}

export { ensureArmyGroupFormationColumns };
