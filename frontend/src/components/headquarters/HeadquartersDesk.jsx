import { isIndicatorsCompact } from '../../utils/stateIndicatorsUi';
import ConfederationSpend from './ConfederationSpend';
import HeadquartersDecisionQueue from './HeadquartersDecisionQueue';
import MapPreview from './MapPreview';
import ModeGuide from './ModeGuide';
import StateChanges from './StateChanges';
import StateIndicators from './StateIndicators';

function HeadquartersDesk({ simulationId, mode, state, preview, heading, ...queue }) {
  return (
    <>
      <div className="ks-hq-map">{heading}<MapPreview simulationId={simulationId} state={state} preview={preview} focused /></div>
      <div className="ks-hq-side">
        <HeadquartersDecisionQueue {...queue}>
          <ConfederationSpend notices={queue.summary?.parentConfederations} simulationId={simulationId} />
          <ModeGuide mode={mode} />
        </HeadquartersDecisionQueue>
        {state ? <StateIndicators key={state.id} simulationId={simulationId} stateId={state.id} isCompact={isIndicatorsCompact(queue.rows.length)} /> : null}
      </div>
      <StateChanges simulationId={simulationId} stateId={state?.id ?? null} eventsOnly={Boolean(state)} />
    </>
  );
}

export default HeadquartersDesk;
