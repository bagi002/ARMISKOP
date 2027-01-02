import { useMemo, useState } from 'react';
import { stateRelationsHref } from '../../../utils/diplomacyNavigationUi';
import { stateNameMap } from '../../../utils/diplomacyUi';
import { confederationTreatyBlock } from '../../../utils/diplomacyLimitsUi';
import { resolveForeignStep } from '../../../utils/foreignStateUi';
import { buildPairHistory } from '../../../utils/relationsBriefUi';
import RelationActionModal from '../../diplomacy/relations/RelationActionModal';
import RelationActions from '../../diplomacy/relations/RelationActions';
import { DossierEvents, DossierForecast } from '../../diplomacy/relations/DossierRecord';
import { GameButton } from '../../ui';
import RelationHistoryChart from './RelationHistoryChart';

const stepPath = (step, { simulationId, stateId }) => (step.kind === 'war'
  ? `/simulations/${simulationId}/wars/${step.warId}`
  : step.kind === 'talks' ? stateRelationsHref(simulationId, stateId) : null);

// Odnos sa tuđom državom (REQ-SW-1391): prvo radnja koja odgovara odnosu, pa kako se odnos kretao i zašto se mijenja.
function ForeignRelationSection({ simulationId, row, diplomacy, access, history }) {
  const { record, busy, error } = diplomacy;
  const stateId = record.state.id;
  const [form, setForm] = useState(null);
  const names = useMemo(() => stateNameMap(record.states, record.formerStates), [record]);
  const step = resolveForeignStep(row, { limits: record.diplomacyLimits });
  const to = stepPath(step, { simulationId, stateId });
  const open = (kind, targetId, initialKind) => setForm({ kind, targetId, initialKind });
  const closeAfter = async (work) => {
    if (await work) setForm(null);
  };

  return (
    <>
      <div className="ks-foreign-step">
        <p>{step.text}</p>
        {step.label ? (
          <GameButton variant="primary" to={to ?? undefined} disabled={to ? undefined : busy}
            onClick={to ? undefined : () => open(step.kind, row.stateId, step.treatyKind)}>{step.label}</GameButton>
        ) : null}
      </div>
      <RelationActions simulationId={simulationId} stateId={stateId} row={row} canAct busy={busy} access={access} onAction={open}
        omit={['embassy', step.kind]} offerVariant={confederationTreatyBlock(record.diplomacyLimits, row.stateId) ? null : 'secondary'} offerLabel={step.kind === 'treaty' ? 'Drugi sporazum' : undefined}
        unification={(record.unificationOptions ?? []).find((option) => option.stateId === row.stateId)} />
      <div className="ks-pair ks-foreign-pair">
        <RelationHistoryChart history={history} />
        <DossierForecast forecast={row.forecast} />
        <DossierEvents history={buildPairHistory(stateId, row.stateId, record.pairEvents ?? [])} names={names} />
      </div>
      {form ? (
        <RelationActionModal simulationId={simulationId} form={form} record={record} names={names} busy={busy} error={error} onClose={() => setForm(null)}
          onSendOffer={(offer) => closeAfter(diplomacy.sendOffer(simulationId, offer))}
          onSendUnification={(targetId) => closeAfter(diplomacy.sendUnification(simulationId, stateId, targetId))} />
      ) : null}
    </>
  );
}

export default ForeignRelationSection;
