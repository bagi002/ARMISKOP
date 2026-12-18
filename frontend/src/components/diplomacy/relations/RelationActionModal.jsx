import { GameModal } from '../../ui';
import TreatyOfferForm from '../TreatyOfferForm';
import UltimatumForm from '../UltimatumForm';
import UnificationOfferForm from '../UnificationOfferForm';

const FORM_TITLES = Object.freeze({ treaty: 'Ponudi sporazum', ultimatum: 'Ultimatum', unification: 'Ponudi ujedinjenje' });

// Forma radnje prema izabranoj drzavi.
function RelationActionModal({ form, record, names, busy, onSendOffer, onSendUnification, onClose }) {
  const { kind, targetId } = form;
  const shared = { initialTargetId: targetId, stateId: record.state.id, states: record.states, limits: record.diplomacyLimits, busy, onSubmit: onSendOffer, onCancel: onClose };
  return (
    <GameModal isOpen title={FORM_TITLES[kind]} onClose={busy ? undefined : onClose}>
      {kind === 'unification' ? (
        <UnificationOfferForm hostName={record.state.name} targetName={names.get(targetId)} busy={busy}
          onSubmit={() => onSendUnification(targetId)} onCancel={onClose} />
      ) : null}
      {kind === 'treaty' ? <TreatyOfferForm key={`treaty-${targetId}`} {...shared} /> : null}
      {kind === 'ultimatum' ? <UltimatumForm key={`ultimatum-${targetId}`} {...shared} options={record.ultimatumOptions} /> : null}
    </GameModal>
  );
}

export default RelationActionModal;
