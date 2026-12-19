import { useCallback, useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { fetchMapTemplate } from '../api/mapsApi';

const READY = Object.freeze({ status: 'ready', map: null, error: '' });
const LOADING = Object.freeze({ status: 'loading', map: null, error: '' });

// Jedan rad u editoru mapa (REQ-SW-1202). Kad se nova mapa ili kopija sačuva, adresa dobija njen ID, ali oznaka rada
// (`editorSession` u stanju unosa historije) ostaje ista: editor se ne montira ponovo i mapa se ne učitava preko
// onoga što je igrač u međuvremenu unio. Novo otvaranje i osvježena stranica uvijek čitaju mapu sa servera.
function useMapEditorSession() {
  const { mapId = null } = useParams();
  const location = useLocation();
  const sessionKey = location.state?.editorSession ?? location.key;
  const [record, setRecord] = useState({ sessionKey, ...(mapId ? LOADING : READY) });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!mapId) return setRecord({ sessionKey, ...READY });
    let active = true;
    setRecord({ sessionKey, ...LOADING });
    fetchMapTemplate(mapId)
      .then((map) => active && setRecord({ sessionKey, status: 'ready', map, error: '' }))
      .catch((error) => active && setRecord({ sessionKey, status: 'error', map: null, error: error.message }));
    return () => {
      active = false;
    };
    // `mapId` se u istom radu mijenja samo poslije čuvanja nove mape; tada je nacrt u editoru noviji od servera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { mapId, sessionKey, ...(record.sessionKey === sessionKey ? record : LOADING), retry };
}

export default useMapEditorSession;
