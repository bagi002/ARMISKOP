import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchStateRelations } from '../../api/simulationDiplomacyApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useActionToasts from '../../hooks/useActionToasts';
import useDiplomacy from '../../hooks/useDiplomacy';
import useRelationsRefresh from '../../hooks/useRelationsRefresh';
import { canSendFrom } from '../../utils/diplomacyAccessUi';
import { stateNameMap } from '../../utils/diplomacyUi';
import { announceOpenItemsChanged } from '../../utils/dispatchUi';
import { ErrorState, LoadingState } from '../ui';
import RelationActionModal from './relations/RelationActionModal';
import RelationsWorkspace from './relations/RelationsWorkspace';

// Kartica "Odnosi" (REQ-SW-680): podaci i radnje; raspored je u relations/RelationsWorkspace.
function StateRelationsTab({ simulationId, stateId }) {
  const numericStateId = Number(stateId);
  const access = useMultiplayer();
  const navigate = useNavigate();
  const diplomacy = useDiplomacy(() => fetchStateRelations(simulationId, stateId), [simulationId, stateId], {
    onUnified: async (offer) => {
      await access?.reloadOwnership?.();
      if (offer.absorbedStateId !== numericStateId) return true;
      navigate(`/simulations/${simulationId}/states/${offer.hostStateId}?tab=relations`, { replace: true });
      return false;
    }
  });
  const { record } = diplomacy;
  useActionToasts({ notice: diplomacy.notice, error: record ? diplomacy.error : '' });
  useRelationsRefresh(simulationId, access?.status?.turnNumber, diplomacy.reload);
  const [form, setForm] = useState(null);
  const names = useMemo(() => stateNameMap(record?.states, record?.formerStates), [record]);
  const canAct = canSendFrom(numericStateId, access);

  // Pri prelasku na drugu drzavu stari zapis se ne prikazuje pod novom adresom.
  if (!record || record.state.id !== numericStateId) {
    return diplomacy.error ? <ErrorState message={diplomacy.error} /> : <LoadingState message="Ucitavanje odnosa..." />;
  }

  // Odgovor mijenja i broj otvorenih stavki na Stabu i u navigaciji drzave.
  const andAnnounce = (work) => async (...args) => {
    const succeeded = await work(...args);
    if (succeeded) announceOpenItemsChanged(simulationId);
    return succeeded;
  };
  const handlers = {
    openForm: (kind, targetId) => setForm({ kind, targetId }),
    reload: diplomacy.reload,
    answerOffer: andAnnounce((offer, answer) => diplomacy.answerOffer(simulationId, offer, answer)),
    answerUnification: andAnnounce((offer, answer) => diplomacy.answerUnification(simulationId, offer, answer)),
    cancelAlliance: (treaty, actingId) => diplomacy.cancelAlliance(simulationId, treaty, actingId)
  };

  return (
    <>
      <RelationsWorkspace simulationId={simulationId} stateId={numericStateId} record={record} access={access}
        canAct={canAct} busy={diplomacy.busy} handlers={handlers} />
      {form && canAct ? (
        <RelationActionModal form={form} record={record} names={names} busy={diplomacy.busy} onClose={() => setForm(null)}
          onSendOffer={async (offer) => {
            if (await diplomacy.sendOffer(simulationId, offer)) setForm(null);
          }}
          onSendUnification={async (targetId) => {
            if (await diplomacy.sendUnification(simulationId, numericStateId, targetId)) setForm(null);
          }} />
      ) : null}
    </>
  );
}

export default StateRelationsTab;
