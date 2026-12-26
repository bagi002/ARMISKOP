import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ministryReturnPath } from '../../../utils/diplomacyNavigationUi';
import useRelationsParams from '../../../hooks/useRelationsParams';
import { stateNameMap } from '../../../utils/diplomacyUi';
import { splitProposals } from '../../../utils/multiplayerOwnershipUi';
import { buildAttention } from '../../../utils/relationsBriefUi';
import RelationsDesk from './RelationsDesk';

// Podaci, adresa i radnje Odnosa; kartice i stare adrese tumači RelationsDesk (REQ-SW-1364).
function RelationsWorkspace({ simulationId, stateId, record, access, canAct, busy, handlers, dissolution = null }) {
  const { panel, update } = useRelationsParams();
  const [params] = useSearchParams();
  const names = useMemo(() => stateNameMap(record.states, record.formerStates), [record]);
  const cityNames = useMemo(() => new Map((record.ultimatumOptions?.cities ?? []).map((city) => [city.id, city.name])), [record]);
  const proposals = access.player ? splitProposals(access.status?.proposals ?? [], access.player.id).awaitingMe.length : 0;
  const view = {
    record, names, panel, update,
    attention: buildAttention(stateId, record, { proposals, isOwn: canAct }),
    returnTo: ministryReturnPath(params, simulationId),
    context: { names, cityNames, access, busy, onAnswerOffer: handlers.answerOffer, onAnswerUnification: handlers.answerUnification }
  };
  return <RelationsDesk simulationId={simulationId} stateId={stateId} view={view} canAct={canAct} busy={busy} handlers={handlers} dissolution={dissolution} />;
}

export default RelationsWorkspace;
