import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCompany, fetchIndustry } from '../api/simulationCompaniesApi';

const PENDING = Object.freeze({ value: null, error: '', isLoading: true });

// Jedan zapis sa svojim učitavanjem i greškom; odgovor starijeg zahtjeva se odbacuje. `load` je null kad nema šta da se učita.
function useRecord(load) {
  const [record, setRecord] = useState(PENDING);
  const generation = useRef(0);
  const reload = useCallback(() => {
    const request = ++generation.current;
    if (!load) return Promise.resolve();
    setRecord((current) => ({ ...current, error: '', isLoading: true }));
    return load()
      .then((value) => { if (request === generation.current) setRecord({ value, error: '', isLoading: false }); })
      .catch((error) => { if (request === generation.current) setRecord((current) => ({ ...current, error: error.message, isLoading: false })); });
  }, [load]);
  const setValue = useCallback((value) => setRecord((current) => ({ ...current, value })), []);

  useEffect(() => {
    setRecord(load ? PENDING : { ...PENDING, isLoading: false });
    reload();
    return () => { generation.current += 1; };
  }, [load, reload]);
  return { ...record, reload, setValue };
}

// Pregled industrije i kartica izabrane kompanije (REQ-SW-172). Kad adresa nema firmu, `resolveDefaultId(industry)` bira
// čiji se dosije učitava (REQ-SW-1389); bez nje se učitava samo industrija. Greška jedne firme ne sakriva registar.
function useCompaniesData(simulationId, addressId, resolveDefaultId) {
  const loadIndustry = useCallback(() => fetchIndustry(simulationId), [simulationId]);
  const industry = useRecord(loadIndustry);
  const defaultId = !addressId && industry.value ? resolveDefaultId?.(industry.value) : null;
  const companyId = addressId ?? (defaultId ? String(defaultId) : null);
  const loadCompany = useCallback(() => fetchCompany(simulationId, companyId), [simulationId, companyId]);
  const detail = useRecord(companyId ? loadCompany : null);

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
