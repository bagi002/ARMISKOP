import { useCallback, useEffect, useState } from 'react';
import { answerDiplomacyOffer, cancelDiplomacyTreaty, sendDiplomacyOffer } from '../api/simulationDiplomacyApi';

const ANSWER_NOTICES = { accept: 'Ponuda je prihvacena.', reject: 'Ponuda je odbijena.', withdraw: 'Ponuda je povucena.' };

// Ucitavanje diplomatije i radnje GM-a (REQ-SW-371); load vraca pregled ili odnose drzave.
function useDiplomacy(load, deps) {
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
      await work();
      await reload();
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
    sendOffer: (simulationId, offer) => run(() => sendDiplomacyOffer(simulationId, offer), offer.kind === 'ultimatum' ? 'Ultimatum je poslat.' : 'Ponuda je poslata.'),
    answerOffer: (simulationId, offer, answer) => run(() => answerDiplomacyOffer(simulationId, offer.id, answer), ANSWER_NOTICES[answer]),
    cancelAlliance: (simulationId, treaty, stateId) => run(() => cancelDiplomacyTreaty(simulationId, treaty.id, stateId), 'Raskid saveza je najavljen.')
  };
}

export default useDiplomacy;
