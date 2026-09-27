// Server 409/400 kod vraca korisnika na korak wizard-a bitke u kome je konfliktno polje.
const conflictStepByCode = {
  battle_cooldown_active: 1,
  ceasefire_active: 1,
  leading_actor_not_participant: 1,
  leading_actor_not_active: 1,
  leading_actor_not_state: 1,
  territorial_actor_required: 1,
  territorial_actor_not_member: 1,
  territorial_actor_is_enemy: 1,
  territorial_actor_not_state: 1,
  territorial_actors_equal: 1,
  confederation_without_members: 1,
  leading_actors_same_side: 1,
  leading_actors_equal: 1,
  target_exceeds_backline: 2,
  target_territory_unavailable: 2,
  backline_territory_unavailable: 2,
  state_not_found: 2,
  battle_map_placement_required: 2,
  battle_states_not_bordering: 2,
  battle_border_reserved: 2,
  group_not_on_side: 3,
  overlapping_group_selection: 3,
  no_units_selected: 3,
  empty_units_selected: 3,
  unit_already_engaged: 3,
  missing_ground_component: 3,
  un_contingent_both_sides: 3,
  un_mandate_missing: 3
};

function resolveConflictStep(code) {
  return conflictStepByCode[code] ?? null;
}

export { resolveConflictStep };
