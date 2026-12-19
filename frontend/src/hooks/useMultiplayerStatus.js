import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchMultiplayerStatus } from '../api/simulationMultiplayerApi';
import { PROPOSAL_EVENT } from '../utils/multiplayerSeat';
import { describeEntryError } from '../utils/partyEntryUi';
import { createRecordPoller } from '../utils/recordPoller';
import { STATUS_POLL_MS } from '../utils/softRefreshUi';

const EMPTY_RECORD = Object.freeze({ key: null, status: null, seenTurn: null, connectionError: '', turnLoadFailed: false });

// Stanje partije za igraca (REQ-SW-232, REQ-SW-1209): najvise jedan zahtjev u letu, uz rok. Stanje pripada paru partija i
// igrac iz kojeg je stiglo. Greska ne brise posljednje stanje (kratak prekid ne izbacuje igraca), samo puni connectionError.
function useMultiplayerStatus(simulationId, playerId) {
  const key = playerId ? `${simulationId}:${playerId}` : null;
  const [record, setRecord] = useState(EMPTY_RECORD);
  const active = useRef(null);

  // Kasna izmjena ranije partije ili igraca se odbacuje.
  const update = useCallback((changes) => {
    if (active.current?.key === key) setRecord((previous) => ({ ...previous, ...changes }));
  }, [key]);

  useEffect(() => {
    setRecord({ ...EMPTY_RECORD, key });
    if (!key) return undefined;
    const poller = createRecordPoller({
      load: (signal) => fetchMultiplayerStatus(simulationId, { signal }),
      intervalMs: STATUS_POLL_MS,
      onData: (status) => setRecord((previous) => ({
        ...previous, status, seenTurn: previous.seenTurn ?? status.turnNumber, connectionError: ''
      })),
      onError: (error) => setRecord((previous) => ({ ...previous, connectionError: describeEntryError(error) }))
    });
    active.current = { key, poller };
    poller.refresh();
    globalThis.addEventListener(PROPOSAL_EVENT, poller.refresh);
    return () => {
      active.current = null;
      poller.stop();
      globalThis.removeEventListener(PROPOSAL_EVENT, poller.refresh);
    };
  }, [key, simulationId]);

  const refresh = useCallback(async () => { await active.current?.poller.refresh(); }, []);
  // Odgovor na radnju je noviji od zahtjeva u letu, pa taj zahtjev vise ne smije upisati stanje.
  const setStatus = useCallback((status) => {
    if (active.current?.key === key) active.current.poller.accept(status);
  }, [key]);
  const acknowledgeTurn = useCallback((seenTurn) => update({ seenTurn }), [update]);
  const setTurnLoadFailed = useCallback((turnLoadFailed) => update({ turnLoadFailed }), [update]);

  return useMemo(() => {
    const { status, seenTurn, connectionError, turnLoadFailed } = record.key === key ? record : EMPTY_RECORD;
    const turnChanged = status !== null && seenTurn !== null && status.turnNumber !== seenTurn;
    return { status, connectionError, turnChanged, turnLoadFailed, setStatus, refresh, acknowledgeTurn, setTurnLoadFailed };
  }, [acknowledgeTurn, key, record, refresh, setStatus, setTurnLoadFailed]);
}

export default useMultiplayerStatus;
