import { useCallback, useMemo, useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useStateGovernment from '../../hooks/useStateGovernment';
import { buildCabinet, buildCabinetKpis } from '../../utils/governmentCabinetUi';
import { EmptyState, ErrorState, GameButton, LoadingState, StatTile } from '../ui';
import CabinetBoard from './cabinet/CabinetBoard';
import MinistryDrawer from './MinistryDrawer';
import PendingDecisionsBar from './PendingDecisionsBar';

// Sekcija "Vlada" (REQ-SW-624; ranije REQ-SW-308, REQ-SW-311, REQ-SW-312): pokazatelji, odluke koje cekaju
// premijera kao kartice sa akcijama, kabinet kao kartice i resor u bocnom panelu kita.
// Oznaka AI/igrac na karticama postoji samo u GM partiji.
function StateGovernmentTab({ simulationId, stateId }) {
  const { ownsState, canUseGmTools } = useMultiplayer();
  const government = useStateGovernment(simulationId, stateId);
  const [open, setOpen] = useState(null);
  const close = useCallback(() => setOpen(null), []);
  const openPost = useCallback((postKey, { pick = false } = {}) => setOpen({ postKey, pick }), []);
  const { record } = government;
  const cabinet = useMemo(() => (record ? buildCabinet(record, { showControl: Boolean(canUseGmTools) }) : null), [record, canUseGmTools]);
  const canEdit = ownsState(Number(stateId));

  if (!record) {
    return government.error
      ? <ErrorState message={government.error} action={<GameButton onClick={government.reload}>Pokusaj ponovo</GameButton>} />
      : <LoadingState message="Ucitavanje vlade..." />;
  }
  if (!record.canHaveGovernment) return <EmptyState title="UN nema vladu" message="Ujedinjene nacije nemaju premijera ni ministre." />;

  return (
    <div className="gov-tab">
      <div className="se-kpis">
        {buildCabinetKpis(record).map((kpi) => <StatTile key={kpi.key} label={kpi.label} value={kpi.value} hint={kpi.hint} tone={kpi.tone} />)}
      </div>
      <PendingDecisionsBar simulationId={simulationId} stateId={stateId} record={record} canEdit={canEdit} onAnswered={government.reload} />
      <CabinetBoard cabinet={cabinet} bonusTexts={record.bonusTexts} canEdit={canEdit} onOpen={openPost} />
      {open ? (
        <MinistryDrawer key={open.postKey} simulationId={simulationId} stateId={stateId} record={record} postKey={open.postKey}
          startPicking={open.pick} canEdit={canEdit} government={government} onClose={close} />
      ) : null}
    </div>
  );
}

export default StateGovernmentTab;
