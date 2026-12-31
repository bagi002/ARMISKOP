import { describeRightsDemand } from '../../../../../shared/confederation/index.js';
import { RELATION_DELTAS } from '../../../../../shared/diplomacy/relationPolicy.js';
import { useState } from 'react';
import { answerPendingDecision } from '../../../api/simulationGovernmentApi';
import { MIN_DEMANDED_GAIN, acceptedDemandRelation, describeRelationChange } from '../../../utils/concessionGainUi';
import { compareMemberDemand } from '../../../utils/confederationDeskUi';
import { describePendingDecision } from '../../../utils/governmentCabinetUi';
import { announceOpenItemsChanged } from '../../../utils/dispatchUi';
import { Chip, DataTable } from '../../ui';
import PendingDecisionActions from '../../government/PendingDecisionActions';

const COLUMNS = [
  { key: 'label', label: 'Uslov', rowHeader: true },
  { key: 'current', label: 'Važi sada' },
  { key: 'requested', label: 'Članica traži' }
];

function ConfederationDemand({ simulationId, decision, member, turnNumber, onResolved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { deadline } = describePendingDecision(decision, { turnNumber });
  const rows = compareMemberDemand(member.rights, decision.payload);
  const answer = async (kind, extras) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const record = await answerPendingDecision(simulationId, decision.stateId, decision.id, kind, extras);
      onResolved(record);
      announceOpenItemsChanged(simulationId);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="ks-kf-demand" aria-label="Zahtjev članice">
      <header>
        <h3>Zahtjev članice</h3>
        <Chip tone={deadline.urgent ? 'red' : 'gold'}>{deadline.text}</Chip>
      </header>
      {rows.length ? <DataTable columns={COLUMNS} rows={rows} rowKey="key" label="Važeći i traženi uslovi" />
        : <p>{describeRightsDemand(decision.payload)}</p>}
      <p className="ui-muted">
        Ako prihvatiš sve traženo, odnos se mijenja za {describeRelationChange(acceptedDemandRelation(member.rights, decision.payload) ?? MIN_DEMANDED_GAIN).text}, a odbijanje ga mijenja za {describeRelationChange(RELATION_DELTAS.rightsDemandRejected).text}.
        {' Što više ustupiš, odnos više raste.'}
        {' U kontraponudi sam biraš doprinos i svako traženo pravo.'}
      </p>
      <PendingDecisionActions decision={decision} simulationId={simulationId} rights={member.rights} busy={busy} onAnswer={answer} canEdit />
      {error ? <p className="negative" role="alert">{error}</p> : null}
    </section>
  );
}

export default ConfederationDemand;
