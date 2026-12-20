function publicDiplomacyForViewer(record, access) {
  const states = record?.states ?? [];
  const ids = new Set(states.map((state) => state.id));
  const isKnownPair = ({ stateAId, stateBId }) => ids.has(stateAId) && ids.has(stateBId);
  const canListTreaty = ({ stateAId, stateBId }) => access?.canUseGmTools
    || (!access?.ownsState?.(stateAId) && !access?.ownsState?.(stateBId));
  return {
    states,
    relations: (record?.relations ?? []).filter(isKnownPair),
    treaties: (record?.treaties ?? []).filter((treaty) => treaty.status === 'active' && isKnownPair(treaty) && canListTreaty(treaty))
  };
}

function resolveWorldDiplomacyTab(tab) {
  return tab === 'treaties' ? 'treaties' : 'map';
}

export { publicDiplomacyForViewer, resolveWorldDiplomacyTab };
