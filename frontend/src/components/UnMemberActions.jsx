import { useEffect, useRef, useState } from 'react';
import HudPopover from './shell/HudPopover';
import UnConfirmAction from './UnConfirmAction';
import { GameButton } from './ui';
import { useMultiplayer } from '../context/MultiplayerContext';
import { EXPULSION_MISSING_REASON, formatExpulsionResolutionList } from '../utils/unMembersUi';

// Radnje članstva u podnožju kartice (REQ-SW-1350): na svojoj državi u SP/MP samo „Istupanje“,
// na ostalima (i u GM modu) „Isključenje“ stoji u meniju „Još“ uz provjeru važeće rezolucije.
function UnMemberActions({ member, expulsionResolutionNumbers = [], isBusy, onEndMembership }) {
  const { ownsState, usesSeats } = useMultiplayer();
  const [isConfirmingExpulsion, setIsConfirmingExpulsion] = useState(false);
  const moreRootRef = useRef(null);
  const confirmRootRef = useRef(null);
  const wasConfirmingRef = useRef(false);

  const isOwned = ownsState(member.stateId);
  const showExpulsion = !isOwned || !usesSeats;
  const canExpel = expulsionResolutionNumbers.length > 0;
  const resolutionLabel = formatExpulsionResolutionList(expulsionResolutionNumbers);

  useEffect(() => {
    if (isConfirmingExpulsion) {
      confirmRootRef.current?.querySelector('.variant-ghost')?.focus();
    } else if (wasConfirmingRef.current) {
      moreRootRef.current?.querySelector('.gs-popover-trigger')?.focus();
    }
    wasConfirmingRef.current = isConfirmingExpulsion;
  }, [isConfirmingExpulsion]);

  const handleConfirmKeyDown = (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    setIsConfirmingExpulsion(false);
  };

  return (
    <footer className="un-member-card-actions">
      {isOwned && !isConfirmingExpulsion ? (
        <UnConfirmAction
          label="Istupanje"
          confirmLabel="Potvrdi"
          question={`${member.stateName} napušta UN?`}
          tone="ghost"
          isBusy={isBusy}
          onConfirm={() => onEndMembership(member, 'withdrawal')}
        />
      ) : null}

      {showExpulsion && isConfirmingExpulsion ? (
        <div ref={confirmRootRef} className="un-confirm" onKeyDown={handleConfirmKeyDown}>
          <span className="un-confirm-question">
            {`Isključiti ${member.stateName} iz UN na osnovu važeće rezolucije ${resolutionLabel}?`}
          </span>
          <GameButton
            disabled={isBusy}
            variant="danger"
            onClick={async () => {
              await onEndMembership(member, 'expulsion');
              setIsConfirmingExpulsion(false);
            }}
          >
            Potvrdi
          </GameButton>
          <GameButton
            variant="ghost"
            disabled={isBusy}
            onClick={() => setIsConfirmingExpulsion(false)}
          >
            Odustani
          </GameButton>
        </div>
      ) : null}

      {showExpulsion && !isConfirmingExpulsion ? (
        <div ref={moreRootRef} className="un-member-more-wrap">
          <HudPopover className="un-member-more" align="end" trigger="Još" title={`Radnje · ${member.stateName}`}>
            {({ close }) => (
              <ul className="gs-popover-list un-member-more-list">
                <li>
                  <button
                    type="button"
                    className={`un-member-more-item${canExpel ? ' is-danger' : ' is-disabled'}`}
                    aria-disabled={canExpel && !isBusy ? undefined : 'true'}
                    onClick={(event) => {
                      if (!canExpel || isBusy) {
                        event.preventDefault();
                        return;
                      }
                      close();
                      setIsConfirmingExpulsion(true);
                    }}
                  >
                    <span className="un-member-more-copy">
                      <strong>Isključenje</strong>
                      <small>
                        {canExpel
                          ? `Na osnovu važeće rezolucije ${resolutionLabel}`
                          : EXPULSION_MISSING_REASON}
                      </small>
                    </span>
                  </button>
                </li>
              </ul>
            )}
          </HudPopover>
        </div>
      ) : null}
    </footer>
  );
}

export default UnMemberActions;
