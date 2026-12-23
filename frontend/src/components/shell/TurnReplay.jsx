import { useEffect, useId, useMemo } from 'react';
import { useUiStyle } from '../../context/UiStyleContext';
import useReplayPlayback from '../../hooks/useReplayPlayback';
import useTurnDialogFocus from '../../hooks/useTurnDialogFocus';
import { buildReplayScenes } from '../../utils/turnReplayScene';
import CanvasMapFrame from '../map/CanvasMapFrame';
import { GameButton } from '../ui';

function resolveNote({ isHeld, canPlay }) {
  if (!canPlay) return 'Prikazano je stanje poslije poteza.';
  return isHeld ? 'Prikaz ostaje otvoren dok ga ne zatvoriš.' : 'Klik na mapu odmah prikazuje kraj, Enter ili Esc nastavlja.';
}

function TurnReplayDialog({ replay, isManual, onClose }) {
  const dialogRef = useTurnDialogFocus();
  const id = useId();
  // Greška u podacima mape ne smije zadržati potez: prikaz se tada samo preskače.
  const scenes = useMemo(() => {
    try {
      return buildReplayScenes(replay);
    } catch {
      return null;
    }
  }, [replay]);
  const playback = useReplayPlayback({ scenes, isManual, onClose });
  useEffect(() => {
    if (!scenes) onClose();
  }, [onClose, scenes]);

  return (
    <div ref={dialogRef} className="gs-turn-replay" data-ui-style={useUiStyle() ?? undefined} role="dialog" aria-modal="true" data-turn-dialog="" tabIndex={-1}
      aria-labelledby={`${id}-title`} aria-describedby={`${id}-changes`}>
      <header className="gs-turn-replay-head">
        <h2 id={`${id}-title`}>Promjene na mapi</h2>
        <p>Potez {replay.turnNumber - 1} → {replay.turnNumber}{replay.dateLabel ? <span> · {replay.dateLabel}</span> : null}</p>
      </header>
      <div className="gs-turn-replay-map" onPointerDownCapture={playback.finish} onWheelCapture={playback.finish}>
        {scenes ? (
          <CanvasMapFrame scene={scenes.scene} fitKey={replay.id} initialCamera={scenes.camera} transition={playback.transition}
            ariaLabel="Mapa sa promjenama iz posljednjeg poteza; iste promjene su navedene ispod mape." />
        ) : null}
      </div>
      <footer className="gs-turn-replay-foot">
        <ul id={`${id}-changes`}>
          {replay.changes.lines.map((line) => (
            <li key={line.key}><strong>{line.text}</strong>{line.detail ? <span>{line.detail}</span> : null}</li>
          ))}
        </ul>
        <div className="gs-turn-replay-actions">
          <small>{resolveNote(playback)}</small>
          {playback.canPlay ? <GameButton onClick={playback.repeat}>Ponovi potez</GameButton> : null}
          <GameButton variant="primary" onClick={onClose} data-autofocus="">{isManual ? 'Zatvori' : 'Nastavi'}</GameButton>
        </div>
      </footer>
    </div>
  );
}

// Prikaz poteza preko cijele igre (REQ-SW-1378): između obračuna i novina mapa pokaže kuda je vojska prošla, koja je
// teritorija promijenila vlasnika i gdje je počela bitka.
function TurnReplay({ replay, isManual = false, onClose }) {
  return replay ? <TurnReplayDialog key={`${replay.id}-${isManual}`} replay={replay} isManual={isManual} onClose={onClose} /> : null;
}

export default TurnReplay;
