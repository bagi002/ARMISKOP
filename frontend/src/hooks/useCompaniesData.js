import { useCallback, useEffect, useRef, useState } from 'react';
import { loadScreenRecord, readScreenRecord, writeScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';

const IDLE = Object.freeze({ value: null, error: '', isLoading: false });
const start = (source) => (source ? { value: readScreenRecord(source), error: '', isLoading: true } : IDLE);

// Jedan zapis sa svojim učitavanjem i greškom; odgovor starijeg zahtjeva se odbacuje. `source` je null kad nema šta da se učita,
// a inače odmah daje posljednji poznat zapis (REQ-SW-1420).
function useRecord(source) {
  const [record, setRecord] = useState(() => start(source));
  const generation = useRef(0);
  const target = useRef(source);
  target.current = source;
  const key = source?.key ?? null;
  const load = useCallback((recent) => {
    const request = ++generation.current;
    if (!key) return Promise.resolve();
    setRecord((current) => ({ ...current, error: '', isLoading: true }));
    return loadScreenRecord(target.current, { recent })
      .then((value) => { if (request === generation.current) setRecord({ value, error: '', isLoading: false }); })
      .catch((error) => { if (request === generation.current) setRecord((current) => ({ ...current, error: error.message, isLoading: false })); });
  }, [key]);
  const reload = useCallback(() => load(false), [load]);
  const setValue = useCallback((value) => {
    writeScreenRecord(target.current, value);
    setRecord((current) => ({ ...current, value }));
  }, []);

  useEffect(() => {
    setRecord(start(target.current));
    load(true);
    return () => { generation.current += 1; };
  }, [key, load]);
  return { ...record, reload, setValue };
}

// Pregled industrije i kartica izabrane kompanije (REQ-SW-172). Kad adresa nema firmu, `resolveDefaultId(industry)` bira
// čiji se dosije učitava (REQ-SW-1389); bez nje se učitava samo industrija. Greška jedne firme ne sakriva registar.
function useCompaniesData(simulationId, addressId, resolveDefaultId) {
  const industry = useRecord(screenRecords.industry(simulationId));
  const defaultId = !addressId && industry.value ? resolveDefaultId?.(industry.value) : null;
  const companyId = addressId ?? (defaultId ? String(defaultId) : null);
  const detail = useRecord(companyId ? screenRecords.company(simulationId, companyId) : null);

  const { reload: refreshIndustry } = industry;
  const { reload: reloadDetail } = detail;
  const reload = useCallback(() => Promise.all([refreshIndustry(), reloadDetail()]), [refreshIndustry, reloadDetail]);
  return {
    industry: industry.value,
    detail: String(detail.value?.company?.id) === String(companyId) ? detail.value : null,
    setDetail: detail.setValue,
    isLoading: industry.isLoading || detail.isLoading,
    error: industry.error || detail.error,
    reload,
    refreshIndustry
  };
}

export default useCompaniesData;
