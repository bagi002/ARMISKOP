import { useCallback, useState } from 'react';
import { buildTurnTransition } from '../utils/turnTransitionUi';
import useBigMoment from './useBigMoment';
import useSeatTurnRefresh from './useSeatTurnRefresh';
import useTurnReplay from './useTurnReplay';
import useTurnReport from './useTurnReport';
import useTurnTransition from './useTurnTransition';

// Sve što se poslije poteza otvara preko igre, jedno po jedno: prikaz na mapi (REQ-SW-1378), veliki trenutak
// (REQ-SW-1439), Hronika kroz `overlay`, pa izvještaj poteza (REQ-SW-1383). GM partija umjesto izvještaja ima kratki sažetak. contentKey ponovo montira sadržaj.
function useTurnFlow(simulationId, multiplayer, { simulation, replace, isTutorial }) {
  const [contentKey, setContentKey] = useState(0);
  const replay = useTurnReplay(simulationId, multiplayer, { isReady: Boolean(simulation?.id), isAutomatic: !isTutorial });
  const moment = useBigMoment(simulationId, multiplayer, { isHolding: replay.isHolding, isAutomatic: !isTutorial });
  const report = useTurnReport(simulationId, multiplayer, { isHolding: replay.isHolding || moment.isHolding, isAutomatic: !isTutorial, onLoaded: moment.offer, isMomentHolding: moment.isHolding });
  const summary = useTurnTransition({ isWaiting: replay.isHolding || moment.isHolding || report.hidesSummary });
  const onAdvanced = useCallback((updated) => {
    const transition = buildTurnTransition(simulation, updated, multiplayer);
    summary.show(transition);
    if (transition) {
      moment.expect();
      report.expect();
      replay.start({ turnNumber: transition.turnNumber, dateLabel: transition.subtitle });
    }
    replace(updated);
    setContentKey((key) => key + 1);
  }, [multiplayer, replace, moment.expect, replay.start, report.expect, simulation, summary.show]); // eslint-disable-line react-hooks/exhaustive-deps
  useSeatTurnRefresh(simulationId, multiplayer, onAdvanced);
  return { contentKey, onAdvanced, moment, replay, report, summary };
}

export default useTurnFlow;
