import { formatStateCount } from '../../utils/mapCatalogUi';
import { resolveScenarioStatus, sourceLabel } from '../../utils/libraryUi';
import { Chip } from '../ui';

// Red scenarija na spisku kataloga i čarobnjaka nove igre (REQ-SW-960, REQ-SW-961): ime, stanje, izvor i broj država.
// isOpening: čarobnjak upravo učitava ovaj scenarij (REQ-SW-1185).
function ScenarioRow({ map, isChosen = false, isOpening = false }) {
  const status = resolveScenarioStatus(map);
  return (
    <>
      <span className="mm-library-row">
        <span className="mm-library-name" title={map.name}>{map.name}</span>
        {status.label ? <Chip tone={status.kind === 'blocked' ? 'red' : 'neutral'}>{status.label}</Chip> : null}
        {isOpening ? <Chip tone="blue">Otvara se…</Chip> : null}
        {isChosen && !isOpening && !status.label ? <Chip tone="gold">Izabran</Chip> : null}
      </span>
      <span className="mm-library-meta">{sourceLabel(map)} · {formatStateCount(map)}</span>
    </>
  );
}

export default ScenarioRow;
