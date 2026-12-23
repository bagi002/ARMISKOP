import { useCallback, useEffect, useState } from 'react';
import {
  answerDiplomacyOffer, answerUnificationOffer, cancelDiplomacyTreaty, sendDiplomacyOffer, sendUnificationOffer
} from '../api/simulationDiplomacyApi';
import { OFFER_VALID_TURNS, describeOfferWait } from '../../../shared/diplomacy/index.js';
import useScreenRecord from './useScreenRecord';

const ANSWER_NOTICES = { accept: 'Ponuda je prihvaćena.', reject: 'Ponuda je odbijena.', withdraw: 'Ponuda je povučena.' };

const UNIFICATION_NOTICES = { accept: 'Države su ujedinjene.', reject: 'Ujedinjenje je odbijeno.', withdraw: 'Ponuda ujedinjenja je povučena.' };

// Ucitavanje diplomatije i radnje GM-a (REQ-SW-371); source je pregled ili odnosi drzave iz screenRecords.
// onUnified se zove poslije prihvatanja i vraca false kada ponovno ucitavanje nema smisla (pripojena drzava).
function useDiplomacy(source, { onUnified = null } = {}) {
  const { record, setRecord, loadRecord } = useScreenRecord(source);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => loadRecord().then(setRecord).catch((loadError) => setError(loadError.message)), [loadRecord, setRecord]);

  useEffect(() => {
    reload();
  }, [reload]);

  const run = async (work, successText) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if ((await work()) !== false) await reload();
      setNotice(successText);
      return true;
    } catch (actionError) {
      setError(actionError.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    record,
    error,
    notice,
    busy,
    reload,
    sendOffer: (simulationId, offer) => run(() => sendDiplomacyOffer(simulationId, offer), offer.kind === 'ultimatum' ? 'Ultimatum je poslat. Odgovor ili istek roka stiže ti kao depeša.' : describeOfferWait(OFFER_VALID_TURNS)),
    answerOffer: (simulationId, offer, answer) => run(() => answerDiplomacyOffer(simulationId, offer.id, answer), ANSWER_NOTICES[answer]),
    sendUnification: (simulationId, fromStateId, toStateId) => run(
      () => sendUnificationOffer(simulationId, fromStateId, toStateId), 'Ponuda ujedinjenja je poslata.'
    ),
    answerUnification: (simulationId, offer, answer) => run(async () => {
      await answerUnificationOffer(simulationId, offer.id, answer);
      return answer === 'accept' ? onUnified?.(offer) : undefined;
    }, UNIFICATION_NOTICES[answer]),
    cancelAlliance: (simulationId, treaty, stateId) => run(() => cancelDiplomacyTreaty(simulationId, treaty.id, stateId), 'Raskid saveza je najavljen.')
  };
}

export default useDiplomacy;
