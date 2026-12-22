// Efektivna površina države u km² (REQ-011, REQ-SW-1355):
// konfederacija je holding sa sopstvenom kolonom territories = 0, pa joj se
// površina računa kao zbir teritorija aktivnih (neapsorbovanih) članica.
function effectiveTerritoryKm2Sql(stateAlias) {
  return `CASE
    WHEN ${stateAlias}.is_confederation = 1 THEN COALESCE((
      SELECT SUM(cf_member.territories)
      FROM simulation_confederation_members cf_link
      INNER JOIN simulation_states AS cf_member
        ON cf_member.id = cf_link.member_state_id
      WHERE cf_link.simulation_id = ${stateAlias}.simulation_id
        AND cf_link.confederation_state_id = ${stateAlias}.id
        AND cf_member.absorbed_into_state_id IS NULL
    ), 0)
    ELSE COALESCE(${stateAlias}.territories, 0)
  END`;
}

function resolveEffectiveTerritoryKm2(state, members = []) {
  if (!state) return 0;
  if (!state.isConfederation) {
    return Number(state.territoryKm2 ?? state.territories ?? 0);
  }
  return members.reduce((total, member) => {
    return total + Number(member?.territoryKm2 ?? member?.territories ?? 0);
  }, 0);
}

export { effectiveTerritoryKm2Sql, resolveEffectiveTerritoryKm2 };
