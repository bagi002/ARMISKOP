import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTurnReportControls } from '../../context/TurnReportContext';
import { mailOfferHref } from '../../utils/diplomacyNavigationUi';
import {
  MAIL_PARAM,
  OPEN_INBOUND_MAIL_EVENT,
  readLastOffersOpenedTurn,
  readMailSelection,
  shouldAutoOpenMail,
  writeLastOffersOpenedTurn
} from '../../utils/inboundMailUi';
import OfferDossier from './OfferDossier';

// Red dolaznih predloga na Središtu (REQ-SW-661, REQ-SW-1291). Odgovor ide kroz dosije Odnosa.
function InboundMailQueue({ simulationId, summary, turnNumber }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Pošta čeka izvještaj poteza, a za potez koji on pokriva ne otvara se sama (REQ-SW-1383).
  const report = useTurnReportControls();
  const isHeld = Boolean(report?.isBlocking);
  const coveredTurn = report?.coveredTurn ?? null;
  const posta = readMailSelection(params);
  const [items, setItems] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [missingId, setMissingId] = useState(null);

  useEffect(() => {
    const mail = summary?.incomingMail ?? [];
    setItems(mail);
    if (posta) {
      if (!summary) return;
      if (Number.isFinite(turnNumber)) writeLastOffersOpenedTurn(simulationId, turnNumber);
      const selected = mail.find((item) => item.id === posta);
      setOpenId(selected?.id ?? null);
      setMissingId(selected ? null : posta);
      return;
    }
    if (!isHeld && shouldAutoOpenMail({
      turnNumber,
      lastOpenedTurn: readLastOffersOpenedTurn(simulationId),
      count: mail.length
    })) {
      writeLastOffersOpenedTurn(simulationId, turnNumber);
      if (coveredTurn !== null && Number(coveredTurn) === Number(turnNumber)) return;
      setOpenId(mail[0]?.id ?? null);
      setMissingId(null);
    }
  }, [summary, simulationId, turnNumber, posta, isHeld, coveredTurn]);

  useEffect(() => {
    const onOpen = (event) => {
      const mail = summary?.incomingMail ?? items;
      if (!mail.length) return;
      setItems(mail);
      const selected = mail.find((item) => item.id === event.detail?.itemId);
      if (selected) {
        navigate(mailOfferHref(simulationId, selected));
        return;
      }
      setOpenId(mail[0].id);
      setMissingId(null);
    };
    globalThis.addEventListener(OPEN_INBOUND_MAIL_EVENT, onOpen);
    return () => globalThis.removeEventListener(OPEN_INBOUND_MAIL_EVENT, onOpen);
  }, [summary, items, navigate, simulationId]);

  const close = () => {
    setOpenId(null);
    setMissingId(null);
    if (!posta) return;
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete(MAIL_PARAM);
      return next;
    }, { replace: true });
  };

  const select = (id) => {
    setOpenId(id);
    setMissingId(null);
    if (!posta) return;
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set(MAIL_PARAM, id);
      return next;
    }, { replace: true });
  };

  if (!openId && !missingId) return null;
  return (
    <OfferDossier
      simulationId={simulationId}
      items={items}
      selectedId={openId}
      missingId={missingId}
      onSelect={select}
      onClose={close}
    />
  );
}

export default InboundMailQueue;
