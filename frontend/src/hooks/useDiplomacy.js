import { useCallback, useEffect, useState } from 'react';
import {
  answerDiplomacyOffer, answerUnificationOffer, cancelDiplomacyTreaty, sendDiplomacyOffer, sendUnificationOffer
} from '../api/simulationDiplomacyApi';
import { OFFER_VALID_TURNS, describeOfferWait } from '../../../shared/diplomacy/index.js';

const ANSWER_NOTICES = { accept: 'Ponuda je prihvacena.', reject: 'Ponuda je odbijena.', withdraw: 'Ponuda je povucena.' };

const UNIFICATION_NOTICES = { accept: 'Drzave su ujedinjene.', reject: 'Ujedinjenje je odbijeno.', withdraw: 'Ponuda ujedinjenja je povucena.' };

// Ucitavanje diplomatije i radnje GM-a (REQ-SW-371); load vraca pregled ili odnose drzave.
// onUnified se zove poslije prihvatanja i vraca false kada ponovno ucitavanje nema smisla (pripojena drzava).
function useDiplomacy(load, deps, { onUnified = null } = {}) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(() => load().then(setRecord).catch((loadError) => setError(loadError.message)), deps);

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
    sendOffer: (simulationId, offer) => run(() => sendDiplomacyOffer(simulationId, offer), offer.kind === 'ultimatum' ? 'Ultimatum je poslat. Odgovor ili istek roka stize ti kao depesa.' : describeOfferWait(OFFER_VALID_TURNS)),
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
