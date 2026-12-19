import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveMap } from '../api/mapsApi';
import { deriveMapName } from '../utils/mapDraftUi';
import { describeSaveError, describeSaveSuccess } from '../utils/mapEditorUi';

const NO_NOTICE = Object.freeze({ type: '', text: '', kind: '', target: null });

// Čuvanje u editoru mapa (REQ-SW-585, REQ-SW-1061). `mapId` je moja mapa (PUT); null pravi novu mapu (POST).
// Prepreka prije slanja vraća svoje mjesto (`onBlocked`), a greška servera ostavlja nacrt netaknut.
// Uređivanje je dozvoljeno i dok zahtjev traje (REQ-SW-1202): sačuvano je samo ono što je poslato, a nova mapa dobija
// svoju adresu bez ponovnog montiranja editora (`sessionKey`). Ako raspored nije izračunat, čuvanje ga zatraži i
// sačeka (REQ-SW-1217), pa šalje nacrt kakav je tada.
function useMapEditorSave({ draft, mapId, sessionKey, obstacle, onBlocked }) {
  const navigate = useNavigate();
  const [isSaving, setSaving] = useState(false);
  // { asNew } dok čuvanje čeka raspored.
  const [waiting, setWaiting] = useState(null);
  const [notice, setNotice] = useState(NO_NOTICE);
  const isInFlight = useRef(false);
  const isMounted = useRef(false);
  const recordId = useRef(mapId);
  const latestSignature = useRef(draft.signature);
  latestSignature.current = draft.signature;

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Poruka prepreke prati nacrt: ispravljena prepreka nestaje, a sljedeća zamjenjuje njen tekst i radnju.
  useEffect(() => {
    setNotice((current) => {
      if (current.kind !== 'obstacle' || (current.text === obstacle.message && current.target === obstacle.target)) return current;
      return obstacle.message ? { ...current, text: obstacle.message, target: obstacle.target } : NO_NOTICE;
    });
  }, [obstacle.message, obstacle.target]);

  // "Sačuvaj kao novu" ne dira otvorenu mapu: pravi novu i nastavlja rad na njoj.
  const send = useCallback(async ({ asNew }) => {
    const targetId = asNew ? null : recordId.current;
    isInFlight.current = true;
    setSaving(true);
    setNotice(NO_NOTICE);
    try {
      // Kopija moje mape dobija oznaku u imenu, da se ne pomiješa sa originalom.
      const payload = asNew && recordId.current ? { ...draft.payload, name: deriveMapName(draft.payload.name) } : draft.payload;
      const saved = await saveMap(targetId, payload);
      // Igrač je izašao dok je zahtjev trajao: mapa je u katalogu, a editor ga ne vraća nazad.
      if (!isMounted.current) return true;
      recordId.current = saved.id;
      draft.markSaved(payload.name);
      const hasLaterEdits = latestSignature.current !== draft.signature;
      setNotice({ type: 'success', text: describeSaveSuccess(saved.name, hasLaterEdits), kind: 'save', target: null });
      if (!targetId) navigate(`/maps/${saved.id}/edit`, { replace: true, state: { editorSession: sessionKey } });
      return true;
    } catch (error) {
      setNotice({ type: 'error', text: describeSaveError(error.message), kind: 'save', target: null });
      return false;
    } finally {
      isInFlight.current = false;
      setSaving(false);
    }
  }, [draft, navigate, sessionKey]);

  const persist = useCallback(async ({ asNew }) => {
    if (isInFlight.current) return false;
    if (obstacle.message) {
      setNotice({ type: 'error', text: obstacle.message, kind: 'obstacle', target: obstacle.target });
      onBlocked(obstacle.target);
      return false;
    }
    if (draft.layoutStatus === 'ready') return send({ asNew });
    isInFlight.current = true;
    setSaving(true);
    setNotice(NO_NOTICE);
    draft.requestLayout(true);
    setWaiting({ asNew });
    return false;
  }, [draft, obstacle, onBlocked, send]);

  // Čekanje se završava slanjem, preprekom nastalom u međuvremenu ili greškom rasporeda.
  useEffect(() => {
    if (!waiting || (!obstacle.message && draft.layoutStatus === 'computing')) return;
    isInFlight.current = false;
    setSaving(false);
    setWaiting(null);
    draft.requestLayout(false);
    if (!obstacle.message && draft.layoutStatus === 'failed') {
      setNotice({ type: 'error', text: describeSaveError(draft.layoutError), kind: 'save', target: null });
    } else persist(waiting);
  }, [waiting, draft, obstacle.message, persist]);

  return {
    isSaving,
    notice,
    hasSaveError: notice.kind === 'save' && notice.type === 'error',
    clearNotice: useCallback(() => setNotice(NO_NOTICE), []),
    save: useCallback(() => persist({ asNew: false }), [persist]),
    saveAsNew: useCallback(() => persist({ asNew: true }), [persist])
  };
}

export default useMapEditorSave;
