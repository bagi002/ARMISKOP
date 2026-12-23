import { useUiStyle } from '../../../context/UiStyleContext';
import { GameModal } from '../../ui';
import WarDeclarationModal from '../../war/declaration/WarDeclarationModal';
import TreatyOfferForm from '../TreatyOfferForm';
import UltimatumForm from '../UltimatumForm';
import UnificationOfferForm from '../UnificationOfferForm';
import TreatyOfferDeskForm from './TreatyOfferDeskForm';

const FORM_TITLES = Object.freeze({ treaty: 'Ponudi sporazum', ultimatum: 'Ultimatum', unification: 'Ponudi ujedinjenje' });

// Forma radnje prema izabranoj drzavi.
function RelationActionModal({ simulationId, form, record, names, busy, error, onSendOffer, onSendUnification, onClose }) {
  const { kind, targetId, initialKind } = form;
  const TreatyForm = useUiStyle() === 'komanda' ? TreatyOfferDeskForm : TreatyOfferForm;
  const shared = { initialTargetId: targetId, stateId: record.state.id, states: record.states, limits: record.diplomacyLimits, busy, onSubmit: onSendOffer, onCancel: onClose };
  if (kind === 'war') {
    return <WarDeclarationModal simulationId={simulationId} ownId={record.state.id} opponentId={targetId} participantOptions={record.states} onClose={onClose} />;
  }
  return (
    <GameModal isOpen title={FORM_TITLES[kind]} onClose={busy ? undefined : onClose}>
      {kind === 'unification' ? (
        <UnificationOfferForm hostName={record.state.name} targetName={names.get(targetId)} busy={busy}
          onSubmit={() => onSendUnification(targetId)} onCancel={onClose} />
      ) : null}
      {kind === 'treaty' ? <TreatyForm key={`treaty-${targetId}`} {...shared} initialKind={initialKind} error={error} /> : null}
      {kind === 'ultimatum' ? <UltimatumForm key={`ultimatum-${targetId}`} {...shared} options={record.ultimatumOptions} /> : null}
    </GameModal>
  );
}

export default RelationActionModal;
