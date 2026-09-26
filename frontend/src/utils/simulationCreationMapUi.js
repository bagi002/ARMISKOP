import { buildLayoutEntries, layoutKey, resolveCreationColors } from './mapEngine.js';

function buildCreationMapModel(statesForSubmit) {
  const entries = buildLayoutEntries(statesForSubmit);
  const groups = statesForSubmit
    .map((state, index) => ({ state, index }))
    .filter(({ state }) => state.type === 'confederation')
    .map(({ state, index }) => ({ key: layoutKey(index), name: state.name }));
  return { entries, groups };
}

function buildDefaultCreationColors(statesForSubmit) {
  const colors = {};
  resolveCreationColors(statesForSubmit).forEach((resolved, index) => {
    colors[layoutKey(index)] = resolved.color;
    resolved.memberColors.forEach((color, memberIndex) => {
      colors[layoutKey(index, memberIndex)] = color;
    });
  });
  return colors;
}

function applyCreationColors(statesForSubmit, colors) {
  return statesForSubmit.map((state, index) => ({
    ...state,
    color: colors[layoutKey(index)],
    memberStates: (state.memberStates ?? []).map((member, memberIndex) => ({
      ...member,
      color: colors[layoutKey(index, memberIndex)]
    }))
  }));
}

export { applyCreationColors, buildCreationMapModel, buildDefaultCreationColors };
