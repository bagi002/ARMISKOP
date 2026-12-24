import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { tenderContractForAllocation } from '../utils/tenderAllocationUi';
import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';

// Obrazac i radnje tendera na spisku „U toku“ (REQ-SW-1458): raspisivanje, izbor ponude, otkaz i raspored isporuke.
// `onSettled(tenderId)` bira tender na koji se radnja odnosi. Poslije radnje fokus ide na detalj, jer dugme sa kojeg je
// krenula nestaje (REQ-SW-1052); odgovor koji stigne poslije promjene kupca se ne prikazuje (REQ-SW-1203).
function useTenderDesk({ create, award, cancel }, onSettled) {
  const [params, setParams] = useSearchParams();
  const [isOpened, setOpened] = useState(false);
  const [allocationContract, setAllocationContract] = useState(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const detailRef = useRef(null);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);
  useEffect(() => {
    if (focusRequest) detailRef.current?.focus();
  }, [focusRequest]);

  const request = params.get('newTender');
  const focusDetail = () => setFocusRequest((count) => count + 1);
  const closeForm = () => {
    setOpened(false);
    if (request) setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('newTender');
      return next;
    }, { replace: true });
  };

  return {
    detailRef, allocationContract, closeForm,
    isFormOpen: isOpened || Boolean(request),
    openForm: () => setOpened(true),
    formKey: request ?? 'manual',
    initialCategory: armyCategoryLabels.find(({ value }) => value === request)?.value,
    closeAllocation() {
      setAllocationContract(null);
      focusDetail();
    },
    async submit(payload) {
      const tender = await create(payload);
      if (!tender || !isMounted.current) return;
      setOpened(false);
      onSettled(tender.id);
      focusDetail();
    },
    async award(tenderId, bidId) {
      const result = await award(tenderId, bidId);
      if (!result || !isMounted.current) return;
      onSettled(tenderId);
      const contract = tenderContractForAllocation(result);
      if (contract) setAllocationContract(contract);
      else focusDetail();
    },
    async cancel(tenderId) {
      if (!(await cancel(tenderId)) || !isMounted.current) return;
      onSettled(tenderId);
      focusDetail();
    }
  };
}

export default useTenderDesk;
