import { useMemo, useState } from 'react';
import { describeDraftChange } from '../utils/defenseMandateDraftUi';

const NO_DIRECTIVE = Object.freeze({ dirty: false, plan: null });

// Nesačuvane izmjene svih smjernica jednog resora (REQ-SW-1422). Nacrt ostaje dok igrač pregleda druge smjernice,
// a `guard` pita prije svake radnje koja bi ga odbacila.
function useDirectiveDrafts(options) {
  const [params, setParams] = useState({});
  const [directive, setDirective] = useState(NO_DIRECTIVE);
  const [pending, setPending] = useState(null);
  const unsaved = useMemo(() => new Set((options ?? []).filter((option) => {
    if (option.directiveMinistry) return directive.dirty;
    if (!params[option.key]) return false;
    const { changes, errors } = describeDraftChange(option, { enabled: option.enabled, params: params[option.key] });
    return changes.length > 0 || Object.keys(errors).length > 0;
  }).map(({ key }) => key)), [options, params, directive.dirty]);

  return {
    params,
    unsaved,
    plan: directive.plan,
    setDirective,
    change: (key, next) => setParams((current) => ({ ...current, [key]: next })),
    guard: (action) => (unsaved.size ? setPending(() => action) : action()),
    asking: Boolean(pending),
    discard: () => { const action = pending; setPending(null); action?.(); },
    keep: () => setPending(null)
  };
}

export default useDirectiveDrafts;
