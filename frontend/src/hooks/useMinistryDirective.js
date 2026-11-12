import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchMinistryDirective, saveMinistryDirective } from '../api/simulationGovernmentApi';
import { normalizeMinistryDirective, planMinistry } from '../utils/governmentEngine';

// Mandat ministra (REQ-SW-312..314): nacrt podesavanja sa pregledom uzivo (isti planer kao potez)
// i cuvanje. refreshKey ponovo ucitava (npr. promena ministra).
function useMinistryDirective(simulationId, stateId, ministry, refreshKey) {
  const [record, setRecord] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const accept = (next) => {
    setRecord(next);
    setDraft(next.directive);
  };

  const load = useCallback(async () => {
    try {
      accept(await fetchMinistryDirective(simulationId, stateId, ministry));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId, ministry]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const draftPlan = useMemo(() => (record && draft ? planMinistry(ministry, record.input, draft) : null), [ministry, record, draft]);
  const dirty = Boolean(record && draft)
    && JSON.stringify(record.directive) !== JSON.stringify(normalizeMinistryDirective(ministry, draft));

  const save = async () => {
    setBusy(true);
    setNotice('');
    try {
      accept(await saveMinistryDirective(simulationId, stateId, ministry, normalizeMinistryDirective(ministry, draft)));
      setError('');
      setNotice('Upravljanje je sacuvano.');
      return true;
    } catch (saveError) {
      setError(saveError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    record,
    draft,
    draftPlan,
    dirty,
    error,
    notice,
    busy,
    update: (patch) => setDraft((current) => ({ ...current, ...patch })),
    setDraft,
    reset: () => record && setDraft(record.directive),
    save
  };
}

export default useMinistryDirective;
