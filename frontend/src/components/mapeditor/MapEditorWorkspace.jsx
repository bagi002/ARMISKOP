import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useMapDraft from '../../hooks/useMapDraft';
import useMapEditorKeys from '../../hooks/useMapEditorKeys';
import useMapEditorSave from '../../hooks/useMapEditorSave';
import useMapExitGuard from '../../hooks/useMapExitGuard';
import useUiModule from '../../hooks/useUiModule';
import { MAP_EDITOR_STEPS } from '../../utils/mapDraftUi';
import { describeExitRisk, describeStartYearProblem, resolveSaveStatus } from '../../utils/mapEditorUi';
import { StyleScope } from '../komanda';
import { ConfirmDialog } from '../ui';
import MapEditorNotice from './MapEditorNotice';
import MapEditorProperties from './MapEditorProperties';
import MapEditorStepView from './MapEditorStepView';
import MapEditorToolRail from './MapEditorToolRail';
import MapEditorTopBar from './MapEditorTopBar';

// Editor mapa preko cijelog ekrana u Atlasu (REQ-SW-585, REQ-SW-1060): gore naslov, status i čuvanje, lijevo
// alatna traka koraka, u sredini platno sa naslovom koraka, desno svojstva. Izlaz sa nesačuvanim izmjenama traži potvrdu,
// i kad ga pokrene Nazad ili Naprijed pregledača (REQ-SW-1201).
function MapEditorWorkspace({ mapId, sessionKey, initial, basedOn = null }) {
  const navigate = useNavigate();
  const desk = useUiModule('mapEditor');
  const [stepKey, setStepKey] = useState('states');
  const draft = useMapDraft(initial, { stepKey });
  const fieldRefs = useRef({});
  const canvasHeadingRef = useRef(null);

  const yearProblem = describeStartYearProblem(draft.startYear);
  const obstacle = useMemo(() => (yearProblem
    ? { message: yearProblem, target: 'startYear' }
    : { message: draft.problem, target: draft.problemTarget }), [yearProblem, draft.problem, draft.problemTarget]);

  // Kada države postanu neispravne, platno se vraća na korak "Države".
  const visibleStep = draft.layoutProblem ? 'states' : stepKey;
  const openStep = useCallback((key) => {
    setStepKey(key);
    globalThis.requestAnimationFrame?.(() => canvasHeadingRef.current?.focus());
  }, []);
  const focusField = useCallback((key) => fieldRefs.current[key]?.focus(), []);
  const onBlocked = useCallback((target) => {
    if (target === 'name' || target === 'startYear') focusField(target);
  }, [focusField]);

  const saving = useMapEditorSave({ draft, mapId, sessionKey, obstacle, onBlocked });
  const leave = useCallback(() => navigate('/maps'), [navigate]);
  const { isExitOpen, requestExit, confirmExit, cancelExit } = useMapExitGuard({ isDirty: draft.isDirty, onLeave: leave });
  useMapEditorKeys({ save: saving.save, requestExit, isDirty: draft.isDirty });

  const selectStep = (key) => {
    if (saving.notice.kind === 'obstacle') saving.clearNotice();
    setStepKey(key);
  };
  const onNoticeAction = (action) => (action.kind === 'field' ? focusField(action.key) : openStep(action.key));
  const status = resolveSaveStatus({ isSaving: saving.isSaving, hasError: saving.hasSaveError, isDirty: draft.isDirty, hasRecord: Boolean(mapId) });
  const step = MAP_EDITOR_STEPS.find((entry) => entry.key === visibleStep);

  return (
    <StyleScope active={desk} className={desk ? 'me-root ks-map-editor' : 'me-root'}>
      <MapEditorTopBar title={draft.name.trim() || 'Nova mapa'} status={status} isSaving={saving.isSaving}
        onSave={saving.save} onSaveAsNew={mapId ? saving.saveAsNew : null} onExit={requestExit} basedOn={basedOn} />
      <MapEditorNotice notice={saving.notice} onAction={onNoticeAction} onDismiss={saving.clearNotice} />
      <div className="me-body">
        <MapEditorToolRail stepKey={visibleStep} onSelect={selectStep} lockedReason={draft.layoutProblem} />
        <main className="me-canvas" aria-labelledby="me-step-title">
          <header className="me-canvas-head">
            <h2 id="me-step-title" ref={canvasHeadingRef} tabIndex={-1}>{step?.label}</h2>
            {step ? <p>{step.hint}</p> : null}
          </header>
          <MapEditorStepView stepKey={visibleStep} draft={draft} />
        </main>
        <MapEditorProperties draft={draft} yearProblem={yearProblem} fieldRefs={fieldRefs}
          showNameError={saving.notice.target === 'name'} onOpenStep={openStep} />
      </div>
      <ConfirmDialog
        isOpen={isExitOpen}
        title="Izaći bez čuvanja?"
        message={describeExitRisk({ isSaving: saving.isSaving, hasRecord: Boolean(mapId) })}
        confirmLabel="Izađi bez čuvanja"
        cancelLabel="Ostani u editoru"
        tone="red"
        onConfirm={confirmExit}
        onCancel={cancelExit}
      />
    </StyleScope>
  );
}

export default MapEditorWorkspace;
