import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useWarDeclaration from '../../../hooks/useWarDeclaration';
import { joinNames } from '../../../utils/warDeclarationUi';
import { ErrorState, GameButton, GameModal, LoadingState, LockedAction } from '../../ui';
import WarDeclarationConfirm from './WarDeclarationConfirm';
import WarDeclarationPreview from './WarDeclarationPreview';
import WarDeclarationSides from './WarDeclarationSides';

// Objava rata igrača (REQ-SW-1392): protivnik, procjena sa posljedicama, pa potvrda kao zaseban korak.
function WarDeclarationModal({ simulationId, ownId, opponentId = null, participantOptions, onClose, onDeclared }) {
  const navigate = useNavigate();
  const { ownsState } = useMultiplayer();
  const ownOptions = useMemo(() => participantOptions.filter((option) => ownsState(option.id)), [ownsState, participantOptions]);
  const [ownIds, setOwnIds] = useState(() => [Number(ownId ?? ownOptions[0]?.id)].filter((id) => ownOptions.some((option) => option.id === id)));
  const [opponentIds, setOpponentIds] = useState(() => (opponentId ? [Number(opponentId)] : []));
  const [isConfirming, setIsConfirming] = useState(false);
  const { preview, error, isLoading, notice, isDeclaring, declare, reload, clearNotice } = useWarDeclaration(simulationId, ownIds, opponentIds, (result) => {
    onDeclared?.(result);
    onClose();
    navigate(`/simulations/${simulationId}/wars/${result.createdWarId}`);
  });
  const choose = (setIds) => (ids) => {
    clearNotice();
    setIds(ids);
  };
  const opponents = preview ? joinNames(preview.opponents.map((profile) => profile.name)) : '';
  const isReady = Boolean(preview?.key) && !isLoading;

  return (
    <GameModal isOpen title={isConfirming ? 'Potvrdi objavu rata' : opponents ? `Objavi rat · ${opponents}` : 'Objavi rat'}
      className="war-declaration-modal" onClose={isDeclaring ? undefined : onClose}>
      {isConfirming && preview ? (
        <WarDeclarationConfirm key={preview.key} preview={preview} isBusy={isDeclaring} error={notice} onBack={() => setIsConfirming(false)}
          onConfirm={async (names) => setIsConfirming(await declare(names))} />
      ) : (
        <>
          <WarDeclarationSides ownOptions={ownOptions} options={participantOptions} ownIds={ownIds} opponentIds={opponentIds}
            isBusy={isDeclaring} onOwnChange={choose(setOwnIds)} onOpponentChange={choose(setOpponentIds)} />
          {notice ? <p className="ks-war-notice" role="alert">{notice}</p> : null}
          {error ? <ErrorState compact title="Posljedice nisu učitane" message={error} onRetry={reload} isRetrying={isLoading} />
            : preview ? <WarDeclarationPreview simulationId={simulationId} preview={preview} />
              : isLoading ? <LoadingState message="Server računa posljedice…" />
                : <p className="ks-tone-quiet">Izaberi protivnika da vidiš odnos snaga i posljedice. Pregled ne objavljuje rat.</p>}
          <div className="ui-modal-actions">
            {preview?.blocker ? <LockedAction size="medium" reason={preview.blocker.message}>Nastavi na potvrdu</LockedAction> : (
              <GameButton variant="primary" disabled={!isReady} onClick={() => {
                clearNotice();
                setIsConfirming(true);
              }}>Nastavi na potvrdu</GameButton>
            )}
            <GameButton variant="ghost" onClick={onClose}>Odustani</GameButton>
          </div>
        </>
      )}
    </GameModal>
  );
}

export default WarDeclarationModal;
