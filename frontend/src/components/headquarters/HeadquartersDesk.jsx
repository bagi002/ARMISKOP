import { useLocation } from 'react-router-dom';
import { buildHeadquartersDecisions } from '../../utils/headquartersDecisionUi';
import ConfederationSpend from './ConfederationSpend';
import DispatchFeed from './DispatchFeed';
import HeadquartersDecisionQueue from './HeadquartersDecisionQueue';
import MapPreview from './MapPreview';
import ModeGuide from './ModeGuide';

function HeadquartersDesk({ simulationId, mode, turnNumber, groups, state, preview, chronicle, heading, ...queue }) {
  const { search } = useLocation();
  const rows = buildHeadquartersDecisions(groups, turnNumber, { simulationId, search });
  return (
    <>
      <div className="ks-hq-map">{heading}<MapPreview simulationId={simulationId} state={state} preview={preview} focused /></div>
      <HeadquartersDecisionQueue {...queue} groups={groups} rows={rows}>
        <ConfederationSpend notices={queue.summary?.parentConfederations} simulationId={simulationId} />
        <ModeGuide mode={mode} />
      </HeadquartersDecisionQueue>
      <DispatchFeed chronicle={chronicle} simulationId={simulationId} featured />
    </>
  );
}

export default HeadquartersDesk;
