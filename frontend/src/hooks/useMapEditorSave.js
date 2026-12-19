import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveMap } from '../api/mapsApi';
import { deriveMapName } from '../utils/mapDraftUi';
import { describeSaveError } from '../utils/mapEditorUi';

const NO_NOTICE = Object.freeze({ type: '', text: '', kind: '', target: null });

// Čuvanje u editoru mapa (REQ-SW-585, REQ-SW-1061). `mapId` je moja mapa (PUT); null pravi novu mapu (POST).
// Prepreka prije slanja vraća svoje mjesto (`onBlocked`), a greška servera ostavlja nacrt netaknut.
function useMapEditorSave({ draft, mapId, obstacle, onBlocked }) {
  const navigate = useNavigate();
  const [isSaving, setSaving] = useState(false);
  const [notice, setNotice] = useState(NO_NOTICE);

  // Poruka prepreke prati nacrt: ispravljena prepreka nestaje, a sljedeća zamjenjuje njen tekst i radnju.
  useEffect(() => {
    setNotice((current) => {
      if (current.kind !== 'obstacle' || (current.text === obstacle.message && current.target === obstacle.target)) return current;
      return obstacle.message ? { ...current, text: obstacle.message, target: obstacle.target } : NO_NOTICE;
    });
  }, [obstacle.message, obstacle.target]);

  // "Sačuvaj kao novu" ne dira otvorenu mapu: pravi novu i nastavlja rad na njoj.
  const persist = useCallback(async ({ asNew }) => {
    if (isSaving) return false;
    if (obstacle.message) {
      setNotice({ type: 'error', text: obstacle.message, kind: 'obstacle', target: obstacle.target });
      onBlocked(obstacle.target);
      return false;
    }
    const targetId = asNew ? null : mapId;
    setSaving(true);
    setNotice(NO_NOTICE);
    try {
      // Kopija moje mape dobija oznaku u imenu, da se ne pomiješa sa originalom.
      const payload = asNew && mapId ? { ...draft.payload, name: deriveMapName(draft.payload.name) } : draft.payload;
      const saved = await saveMap(targetId, payload);
      draft.markSaved();
      setNotice({ type: 'success', text: `Mapa „${saved.name}“ je sačuvana.`, kind: 'save', target: null });
      if (!targetId) navigate(`/maps/${saved.id}/edit`, { replace: true, state: { savedTemplate: saved.template } });
      return true;
    } catch (error) {
      setNotice({ type: 'error', text: describeSaveError(error.message), kind: 'save', target: null });
      return false;
    } finally {
      setSaving(false);
    }
  }, [draft, isSaving, mapId, navigate, obstacle, onBlocked]);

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
