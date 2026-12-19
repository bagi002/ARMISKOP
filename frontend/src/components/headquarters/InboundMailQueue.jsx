import { useEffect, useState } from 'react';
import {
  OPEN_INBOUND_MAIL_EVENT,
  readLastOffersOpenedTurn,
  shouldAutoOpenMail,
  writeLastOffersOpenedTurn
} from '../../utils/inboundMailUi';
import { announceOpenItemsChanged } from '../../utils/dispatchUi';
import OfferDossier from './OfferDossier';

// Red dolaznih predloga sporazuma / ujedinjenja na Sredistu (REQ-SW-661).
function InboundMailQueue({ simulationId, summary, turnNumber }) {
  const [items, setItems] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [queueMode, setQueueMode] = useState(false);

  useEffect(() => {
    const mail = summary?.incomingMail ?? [];
    setItems(mail);
    if (shouldAutoOpenMail({
      turnNumber,
      lastOpenedTurn: readLastOffersOpenedTurn(simulationId),
      count: mail.length
    })) {
      writeLastOffersOpenedTurn(simulationId, turnNumber);
      setOpenId(mail[0]?.id ?? null);
      setQueueMode(true);
    }
  }, [summary, simulationId, turnNumber]);

  useEffect(() => {
    const onOpen = (event) => {
      const mail = summary?.incomingMail ?? items;
      if (!mail.length) return;
      setItems(mail);
      const selected = mail.find((item) => item.id === event.detail?.itemId);
      setOpenId((selected ?? mail[0]).id);
      setQueueMode(!selected);
    };
    globalThis.addEventListener(OPEN_INBOUND_MAIL_EVENT, onOpen);
    return () => globalThis.removeEventListener(OPEN_INBOUND_MAIL_EVENT, onOpen);
  }, [summary, items]);

  const current = items.find((item) => item.id === openId) ?? null;
  const position = current ? items.indexOf(current) + 1 : 0;

  const resolve = (itemId) => {
    const remaining = items.filter((item) => item.id !== itemId);
    setItems(remaining);
    setOpenId(queueMode && remaining.length ? remaining[0].id : null);
    if (!remaining.length) setQueueMode(false);
    announceOpenItemsChanged(simulationId);
  };

  if (!current) return null;
  return (
    <OfferDossier
      simulationId={simulationId}
      item={current}
      position={position}
      total={items.length}
      onResolved={resolve}
      onClose={() => { setOpenId(null); setQueueMode(false); }}
    />
  );
}

export default InboundMailQueue;
