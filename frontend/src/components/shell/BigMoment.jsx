import { useEffect, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUiStyle } from '../../context/UiStyleContext';
import useTurnDialogFocus from '../../hooks/useTurnDialogFocus';
import { playSound } from '../../utils/gameSound';
import { momentAction, momentLabel, momentStates, resolveMomentKey } from '../../utils/turnReport/bigMomentUi';
import { GameButton } from '../ui';

function MomentSide({ side, place }) {
  return (
    <section className={`gs-moment-side is-${place}`} style={side.color ? { '--moment-side': side.color } : undefined}>
      <h3>{side.name}</h3>
      {side.states.length ? <ul>{momentStates(side).map((name) => <li key={name}>{name}</li>)}</ul> : null}
    </section>
  );
}

function BigMomentDialog({ simulationId, moment, onClose }) {
  const dialogRef = useTurnDialogFocus();
  const navigate = useNavigate();
  const id = useId();
  const action = momentAction(simulationId, moment);
  const [first, second] = moment.sides;

  useEffect(() => {
    if (moment.kind === 'war') playSound('war');
  }, [moment]);

  useEffect(() => {
    // Hvatanje na window: prečice ljuske i novine ispod ne vide taster koji pripada ovom ekranu.
    const onKey = (event) => {
      const result = resolveMomentKey(event, Boolean(event.target?.closest?.('[data-moment-action]')));
      if (!result) return;
      event.stopPropagation();
      if (result === 'keep') return;
      event.preventDefault();
      if (result === 'close') onClose();
    };
    globalThis.addEventListener('keydown', onKey, true);
    return () => globalThis.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const openAction = (event) => {
    event.stopPropagation();
    onClose();
    navigate(action.to);
  };

  return (
    <div ref={dialogRef} className={`gs-moment is-${moment.kind}`} data-ui-style={useUiStyle() ?? undefined} role="dialog" aria-modal="true"
      data-turn-dialog="" tabIndex={-1} aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`} onClick={onClose}>
      <div className="gs-moment-band">
        <MomentSide side={first} place="left" />
        <div className="gs-moment-center">
          <p className="gs-moment-label">{momentLabel(moment)}{moment.dateLabel ? <span> · {moment.dateLabel}</span> : null}</p>
          <h2 id={`${id}-title`}>{moment.title}</h2>
          <p id={`${id}-text`} className="gs-moment-text">{moment.consequence}</p>
          <div className="gs-moment-actions">
            <GameButton variant="primary" shortcut="Enter" onClick={onClose} data-autofocus="">Nastavi</GameButton>
            {action ? <GameButton data-moment-action="" onClick={openAction}>{action.label}</GameButton> : null}
          </div>
        </div>
        <MomentSide side={second} place="right" />
      </div>
    </div>
  );
}

// Veliki trenutak partije preko cijele igre (REQ-SW-1439): objava rata, mir, nezavisnost, pad glavnog grada ili savez.
function BigMoment({ simulationId, moment, onClose }) {
  return moment ? <BigMomentDialog key={moment.key} simulationId={simulationId} moment={moment} onClose={onClose} /> : null;
}

export default BigMoment;
