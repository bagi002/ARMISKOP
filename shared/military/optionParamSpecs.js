// Opis parametara opcija mandata (REQ-SW-389, REQ-SW-403): broj sa granicama ili prekidac; paramSpecs opisuje formu.
function numberSpec(key, label, min, max, step, fallback, unit = '') {
  return { key, label, type: 'number', min, max, step, default: fallback, unit };
}

function flagSpec(key, label, fallback) {
  return { key, label, type: 'boolean', default: fallback };
}

function normalizeParam(param, value) {
  if (param.type === 'boolean') return value === undefined || value === null ? param.default : Boolean(value);
  const number = Number(value);
  if (value === undefined || value === null || value === '' || !Number.isFinite(number)) return param.default;
  return Math.min(param.max, Math.max(param.min, number));
}

function defaultSpecParams(spec) {
  return spec ? Object.fromEntries(spec.paramSpecs.map((param) => [param.key, param.default])) : {};
}

function normalizeSpecParams(spec, params = {}) {
  if (!spec) return {};
  return Object.fromEntries(spec.paramSpecs.map((param) => [param.key, normalizeParam(param, params?.[param.key])]));
}

function collectParamLabels(specs) {
  return Object.fromEntries(specs.flatMap((spec) => spec.paramSpecs.map((param) => [param.key, param.label])));
}

export { collectParamLabels, defaultSpecParams, flagSpec, normalizeSpecParams, numberSpec };
