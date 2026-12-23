import ConfederationSpend from './ConfederationSpend';
import DispatchFeed from './DispatchFeed';
import HeadquartersDecisionQueue from './HeadquartersDecisionQueue';
import MapPreview from './MapPreview';
import ModeGuide from './ModeGuide';

function HeadquartersDesk({ simulationId, mode, state, preview, chronicle, heading, ...queue }) {
  return (
    <>
      <div className="ks-hq-map">{heading}<MapPreview simulationId={simulationId} state={state} preview={preview} focused /></div>
      <HeadquartersDecisionQueue {...queue}>
        <ConfederationSpend notices={queue.summary?.parentConfederations} simulationId={simulationId} />
        <ModeGuide mode={mode} />
      </HeadquartersDecisionQueue>
      <DispatchFeed chronicle={chronicle} simulationId={simulationId} featured />
    </>
  );
}

export default HeadquartersDesk;
