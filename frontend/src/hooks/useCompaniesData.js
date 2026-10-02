import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCompany, fetchIndustry } from '../api/simulationCompaniesApi';

// Pregled industrije i kartica izabrane kompanije (REQ-SW-172).
function useCompaniesData(simulationId, companyId) {
  const [industry, setIndustry] = useState(null);
  const [detail, setDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const industryGeneration = useRef(0);

  const reload = useCallback(async () => {
    const request = ++generation.current;
    const industryRequest = ++industryGeneration.current;
    try {
      setIsLoading(true);
      setError('');
      const [industryData, companyData] = await Promise.all([
        fetchIndustry(simulationId),
        companyId ? fetchCompany(simulationId, companyId) : Promise.resolve(null)
      ]);
      if (request !== generation.current) return;
      if (industryRequest === industryGeneration.current) setIndustry(industryData);
      setDetail(companyData);
    } catch (loadError) {
      if (request === generation.current) setError(loadError.message);
    } finally {
      if (request === generation.current) setIsLoading(false);
    }
  }, [simulationId, companyId]);

  useEffect(() => {
    setDetail(null);
    reload();
    return () => { generation.current += 1; industryGeneration.current += 1; };
  }, [reload]);

  const refreshIndustry = useCallback(() => {
    const request = ++industryGeneration.current;
    return fetchIndustry(simulationId).then((value) => {
      if (request === industryGeneration.current) setIndustry(value);
    }).catch((loadError) => {
      if (request === industryGeneration.current) setError(loadError.message);
    });
  }, [simulationId]);

  const selectedDetail = String(detail?.company?.id) === String(companyId) ? detail : null;
  return { industry, detail: selectedDetail, setDetail, isLoading, error, reload, refreshIndustry };
}

export default useCompaniesData;
