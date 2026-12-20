import { GamePanel } from '../ui';
import KinSupportPanel from './KinSupportPanel';

// Tab Sunarodnici na kartici Odnosi (REQ-SW-708): sadrzaj je odmah otvoren, bez dodatnog dugmeta.
function KinSupportCard({ simulationId, stateId, desk = false }) {
  if (desk) return <KinSupportPanel key={stateId} simulationId={simulationId} stateId={stateId} desk />;
  return (
    <GamePanel chamfered={false} eyebrow="Odluke" title="Sunarodnici u drugim državama" className="kin-card">
      <KinSupportPanel key={stateId} simulationId={simulationId} stateId={stateId} />
    </GamePanel>
  );
}

export default KinSupportCard;
