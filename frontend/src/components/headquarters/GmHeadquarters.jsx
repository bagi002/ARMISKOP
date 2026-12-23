import useLatestChronicle from '../../hooks/useLatestChronicle';
import useMapPreview from '../../hooks/useMapPreview';
import { TOUR } from '../../tutorial/tutorialTargets';
import { buildWorldTiles } from '../../utils/headquartersUi';
import { StatTile } from '../ui';
import DispatchFeed from './DispatchFeed';
import MapPreview from './MapPreview';
import StateHeading from './StateHeading';
import TopStatesGrid from './TopStatesGrid';

// Srediste GM partije (REQ-SW-584, REQ-SW-954): isti okvir, a umjesto zadataka stanje svijeta i top liste.
function GmHeadquarters({ simulation, simulationId }) {
  const chronicle = useLatestChronicle(simulationId);
  const preview = useMapPreview(simulationId, { enabled: true, seat: null, turnNumber: simulation.turnNumber });
  return (
    <>
      <StateHeading title="Stanje svijeta" />
      <section className="hq-tiles" aria-label="Stanje svijeta" data-tour={TOUR.hqTiles}>
        {buildWorldTiles(simulation.states).map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} />)}
      </section>
      <div className="hq-columns">
        <div className="hq-column">
          <DispatchFeed chronicle={chronicle} simulationId={simulationId} />
          <TopStatesGrid states={simulation.states} />
        </div>
        <div className="hq-column"><MapPreview simulationId={simulationId} preview={preview} /></div>
      </div>
    </>
  );
}

export default GmHeadquarters;
