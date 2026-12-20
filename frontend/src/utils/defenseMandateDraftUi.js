import { canPremierTunePost, normalizeMandateParams } from '../../../shared/government/mandateRegistry.js';

function createDirectiveDraft(option) {
  return { enabled: Boolean(option.enabled), params: { ...option.params } };
}

function formatDirectiveValue(spec, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (spec.type === 'boolean') return value ? 'Da' : 'Ne';
  return `${Number(value).toLocaleString('sr-RS')}${spec.unit ? ` ${spec.unit}` : ''}`;
}

function describeDraftChange(option, input) {
  const specs = option.paramSpecs ?? [];
  const before = createDirectiveDraft(option);
  const params = { ...input.params };
  const errors = {};
  const changes = [];
  if (before.enabled !== input.enabled) changes.push({
    key: 'enabled', label: 'Stanje smjernice', from: before.enabled ? 'Uključena' : 'Isključena', to: input.enabled ? 'Uključena' : 'Isključena'
  });
  for (const spec of specs) {
    const value = params[spec.key];
    if (spec.type !== 'boolean') {
      const amount = Number(value);
      if (value == null || String(value).trim() === '' || !Number.isFinite(amount) || amount < spec.min || amount > spec.max) {
        errors[spec.key] = `Unesi vrijednost od ${spec.min} do ${spec.max}.`;
      } else {
        params[spec.key] = amount;
      }
    }
    if (!errors[spec.key] && before.params[spec.key] !== params[spec.key]) changes.push({
      key: spec.key,
      label: spec.label,
      from: formatDirectiveValue(spec, before.params[spec.key]),
      to: formatDirectiveValue(spec, params[spec.key])
    });
  }
  return { changes, errors, patch: { enabled: input.enabled, params: { ...params, ...normalizeMandateParams(option.key, params) } } };
}

function describePremierPermission(record) {
  if (!record.premierMayTune) return 'Premijer nema dozvolu za izmjenu mandata Odbrane.';
  return canPremierTunePost('defense', record)
    ? 'Premijer može podešavati ovaj mandat.'
    : 'Dozvola je uključena. Premijerov mandat trenutno ne dopušta podešavanje ministara.';
}

export { createDirectiveDraft, describeDraftChange, describePremierPermission, formatDirectiveValue };
