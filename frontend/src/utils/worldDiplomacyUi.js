function publicDiplomacyForViewer(record, access) {
  const states = (record?.states ?? []).filter((state) => access?.canUseGmTools || !access?.ownsState?.(state.id));
  const ids = new Set(states.map((state) => state.id));
  const visible = ({ stateAId, stateBId }) => ids.has(stateAId) && ids.has(stateBId);
  return {
    states,
    relations: (record?.relations ?? []).filter(visible),
    treaties: (record?.treaties ?? []).filter((treaty) => treaty.status === 'active' && visible(treaty))
  };
}

function resolveWorldDiplomacyTab(tab, mapEnabled = false) {
  if (mapEnabled && (tab === null || tab === 'map')) return 'map';
  return tab === 'treaties' ? 'treaties' : 'matrix';
}

export { publicDiplomacyForViewer, resolveWorldDiplomacyTab };
