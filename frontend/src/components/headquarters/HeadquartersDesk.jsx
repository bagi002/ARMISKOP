import ConfederationSpend from './ConfederationSpend';
import HeadquartersDecisionQueue from './HeadquartersDecisionQueue';
import MapPreview from './MapPreview';
import ModeGuide from './ModeGuide';
import StateChanges from './StateChanges';

function HeadquartersDesk({ simulationId, mode, state, preview, heading, ...queue }) {
  return (
    <>
      <div className="ks-hq-map">{heading}<MapPreview simulationId={simulationId} state={state} preview={preview} focused /></div>
      <HeadquartersDecisionQueue {...queue}>
        <ConfederationSpend notices={queue.summary?.parentConfederations} simulationId={simulationId} />
        <ModeGuide mode={mode} />
      </HeadquartersDecisionQueue>
      <StateChanges simulationId={simulationId} stateId={state?.id ?? null} />
    </>
  );
}

export default HeadquartersDesk;
