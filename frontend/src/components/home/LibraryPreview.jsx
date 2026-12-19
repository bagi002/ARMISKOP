import useSettledValue from '../../hooks/useSettledValue';
import { PREVIEW_DELAY_MS } from '../../utils/libraryUi';
import MapPreview from '../maps/MapPreview';

// Okvir pregleda izabrane stavke (REQ-SW-960): karta scenarija ili neutralan pregled iste veličine, pa
// odsustvo karte ne pomjera raspored. Karta (šablon + raspored u workeru) kreće tek kad se izbor smiri.
function LibraryPreview({ mapId = null, version = null, caption, ribbon = '', neutralTitle, neutralNote }) {
  const settledId = useSettledValue(mapId, PREVIEW_DELAY_MS);
  const showMap = Boolean(mapId) && settledId === mapId;
  return (
    <figure className={`mm-library-preview${ribbon ? ' is-unavailable' : ''}`}>
      {showMap ? <MapPreview key={mapId} mapId={mapId} version={version} /> : null}
      {mapId && !showMap ? <span className="map-preview is-loading" aria-hidden="true" /> : null}
      {!mapId ? (
        <span className="mm-library-neutral">
          <span className="mm-library-neutral-mark" aria-hidden="true" />
          <strong>{neutralTitle}</strong>
          {neutralNote ? <span>{neutralNote}</span> : null}
        </span>
      ) : null}
      {ribbon ? <span className="mm-library-ribbon">{ribbon}</span> : null}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

export default LibraryPreview;
