import { useCallback, useEffect, useMemo, useState } from 'react';
import { saveMinistryDirective } from '../api/simulationGovernmentApi';
import { normalizeMinistryDirective, planMinistry } from '../utils/governmentEngine';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from './useScreenRecord';

const NO_DRAFT = Object.freeze({ base: null, draft: null });

// Mandat ministra (REQ-SW-312..314): nacrt podesavanja sa pregledom uzivo (isti planer kao potez)
// i cuvanje. refreshKey ponovo ucitava (npr. promena ministra).
function useMinistryDirective(simulationId, stateId, ministry, refreshKey) {
  const source = screenRecords.directive(simulationId, stateId, ministry);
  const { record, setRecord, loadRecord } = useScreenRecord(source);
  // Nacrt važi za zapis na kojem je započet (`base`); dok ga igrač ne dira, prati učitane postavke.
  const [edited, setEdited] = useState(NO_DRAFT);
  const pickDraft = (current) => (record && current.base === record ? current.draft : record?.directive ?? null);
  const draft = pickDraft(edited);
  const setDraft = (next) => setEdited((current) => ({
    base: record, draft: typeof next === 'function' ? next(pickDraft(current)) : next
  }));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRecord(await loadRecord());
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [loadRecord, setRecord]);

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
      setRecord(await saveMinistryDirective(simulationId, stateId, ministry, normalizeMinistryDirective(ministry, draft)));
      setError('');
      setNotice('Upravljanje je sačuvano.');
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
