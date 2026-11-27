import { isHexColor, pickPaletteColor, shadeColor } from '../../../shared/map/index.js';

// Boje za prikaz: sacuvana boja ili automatska (palete / nijanse konfederacije).
function resolveStateColors(stateRows) {
  const used = new Set(stateRows.filter((row) => isHexColor(row.color)).map((row) => row.color.toLowerCase()));
  const colorById = new Map();
  const nonMembers = stateRows.filter((row) => row.confederation_state_id === null && !row.is_un_entity);

  nonMembers.forEach((row, order) => {
    const color = isHexColor(row.color) ? row.color.toLowerCase() : pickPaletteColor(used, order);
    used.add(color);
    colorById.set(Number(row.id), color);
  });

  const membersByConfederation = new Map();
  stateRows.filter((row) => row.confederation_state_id !== null).forEach((row) => {
    const key = Number(row.confederation_state_id);
    if (!membersByConfederation.has(key)) membersByConfederation.set(key, []);
    membersByConfederation.get(key).push(row);
  });
  membersByConfederation.forEach((members, confederationId) => {
    const base = colorById.get(confederationId) ?? '#777777';
    members.forEach((row, index) => {
      colorById.set(Number(row.id), isHexColor(row.color) ? row.color.toLowerCase() : shadeColor(base, index, members.length));
    });
  });

  return colorById;
}

function mapStatesForMap(stateRows) {
  const colors = resolveStateColors(stateRows);
  const nameById = new Map(stateRows.map((row) => [Number(row.id), row.name]));
  return stateRows.filter((row) => !row.is_un_entity).map((row) => {
    const confederationId = row.confederation_state_id === null ? null : Number(row.confederation_state_id);
    return {
      id: Number(row.id),
      name: row.name,
      color: colors.get(Number(row.id)),
      storedColor: isHexColor(row.color) ? row.color.toLowerCase() : null,
      territoryKm2: Number(row.territories),
      isConfederation: Boolean(row.is_confederation),
      nationalityId: row.nationality_id == null ? null : Number(row.nationality_id),
      confederationId,
      confederationName: confederationId === null ? null : nameById.get(confederationId) ?? null,
      confederationColor: confederationId === null ? null : colors.get(confederationId) ?? null
    };
  });
}

export { mapStatesForMap, resolveStateColors };
