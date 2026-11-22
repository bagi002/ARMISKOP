import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { saveMap } from '../../api/mapsApi';
import useMapDraft from '../../hooks/useMapDraft';
import { deriveMapName } from '../../utils/mapDraftUi';
import { ConfirmDialog } from '../ui';
import MapEditorProperties from './MapEditorProperties';
import MapEditorStepView from './MapEditorStepView';
import MapEditorToolRail from './MapEditorToolRail';
import MapEditorTopBar from './MapEditorTopBar';

const FIELD_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

// Editor mapa preko cijelog ekrana (REQ-SW-585): gore Sacuvaj/Izadji, lijevo alati, u sredini platno, desno svojstva.
// Esc (ili "Izadji") sa nesacuvanim izmjenama pita za potvrdu.
// `mapId` je moja mapa koja se mijenja (PUT); null pravi novu mapu (POST), i za ugradjenu osnovu (`basedOn`).
function MapEditorWorkspace({ mapId, initial, basedOn = null }) {
  const navigate = useNavigate();
  const [stepKey, setStepKey] = useState('states');
  const draft = useMapDraft(initial, { stepKey });
  const [isSaving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [isExitOpen, setExitOpen] = useState(false);

  const leave = useCallback(() => navigate('/maps'), [navigate]);
  const requestExit = useCallback(() => (draft.isDirty ? setExitOpen(true) : leave()), [draft.isDirty, leave]);

  // "Sacuvaj kao novu" ne dira otvorenu mapu: pravi novu i nastavlja rad na njoj.
  const persist = useCallback(async ({ asNew }) => {
    if (draft.problem) return setMessage({ type: 'error', text: draft.problem });
    const targetId = asNew ? null : mapId;
    setSaving(true);
    try {
      // Kopija moje mape dobija oznaku u imenu, da se ne pomijesa sa originalom.
      const payload = asNew && mapId ? { ...draft.payload, name: deriveMapName(draft.payload.name) } : draft.payload;
      const saved = await saveMap(targetId, payload);
      draft.markSaved();
      setMessage({ type: 'success', text: `Mapa "${saved.name}" je sacuvana.` });
      if (!targetId) navigate(`/maps/${saved.id}/edit`, { replace: true, state: { savedTemplate: saved.template } });
      return true;
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
      return false;
    } finally {
      setSaving(false);
    }
  }, [draft, mapId, navigate]);
  const save = useCallback(() => persist({ asNew: false }), [persist]);
  const saveAsNew = useCallback(() => persist({ asNew: true }), [persist]);

  useEffect(() => {
    const onKey = (event) => {
      if (document.querySelector('[role="dialog"]')) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        save();
      } else if (event.key === 'Escape' && !FIELD_TAGS.has(event.target?.tagName)) {
        event.preventDefault();
        requestExit();
      }
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [requestExit, save]);

  // Kada drzave postanu neispravne, platno se vraca na korak "Drzave".
  const visibleStep = draft.layoutProblem ? 'states' : stepKey;
  const selectStep = (key) => {
    setMessage({ type: '', text: '' });
    setStepKey(key);
  };

  return (
    <div className="me-root">
      <MapEditorTopBar title={draft.name.trim() || 'Nova mapa'} isDirty={draft.isDirty} isSaving={isSaving}
        canSave={!draft.problem} onSave={save} onSaveAsNew={mapId ? saveAsNew : null} onExit={requestExit} basedOn={basedOn} />
      <div className="me-body">
        <MapEditorToolRail stepKey={visibleStep} onSelect={selectStep} lockedReason={draft.layoutProblem} />
        <main className="me-canvas">
          <MapEditorStepView stepKey={visibleStep} draft={draft} />
        </main>
        <MapEditorProperties draft={draft} stepKey={visibleStep} message={message} />
      </div>
      <ConfirmDialog
        isOpen={isExitOpen}
        title="Nesacuvane izmjene"
        message="Mapa ima izmjene koje nisu sacuvane. Ako izadjes, izmjene se gube."
        confirmLabel="Izadji bez cuvanja"
        cancelLabel="Ostani u editoru"
        tone="red"
        onConfirm={leave}
        onCancel={() => setExitOpen(false)}
      />
    </div>
  );
}

export default MapEditorWorkspace;
