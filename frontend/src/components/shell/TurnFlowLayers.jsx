import TurnReport from '../turnReport/TurnReport';
import TurnReplay from './TurnReplay';
import TurnTransition from './TurnTransition';

// Ekrani poslije poteza iznad sadržaja partije; useTurnFlow pušta najviše jedan (REQ-SW-1383).
function TurnFlowLayers({ simulationId, turnNumber, flow }) {
  const { replay, report, summary } = flow;
  return (
    <>
      <TurnReplay replay={replay.shown} isManual={replay.isManual} onClose={replay.close} />
      <TurnTransition transition={summary.transition} isHeld={summary.isHeld} onDismiss={summary.dismiss} />
      {report.isOpen ? <TurnReport simulationId={simulationId} turnNumber={turnNumber} record={report.record} onRetry={report.reload} onClose={report.close} /> : null}
    </>
  );
}

export default TurnFlowLayers;
