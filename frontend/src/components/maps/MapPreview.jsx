import { useEffect, useMemo, useState } from 'react';
import { fetchMapTemplate } from '../../api/mapsApi';
import useMapLayoutWorker from '../../hooks/useMapLayoutWorker';
import { buildPreviewRequest } from '../../utils/mapCatalogUi';

// Mini-pregled mape (REQ-SW-578): crta se iz seed-a i polozaja preko istog workera kao pri kreiranju; slike se ne cuvaju.
// `version` (updatedAt moje mape) ponovo ucitava pregled poslije izmjene u editoru.
function MapPreview({ mapId, version = null }) {
  const [template, setTemplate] = useState(null);
  useEffect(() => {
    let active = true;
    fetchMapTemplate(mapId).then((data) => active && setTemplate(data.template)).catch(() => null);
    return () => {
      active = false;
    };
  }, [mapId, version]);
  const preview = useMemo(() => buildPreviewRequest(template), [template]);
  const { result } = useMapLayoutWorker(preview?.request ?? null);

  if (!result) return <span className="map-preview is-loading" aria-hidden="true" />;
  const { x, y, width, height } = result.viewBox;
  return (
    <svg className="map-preview" viewBox={`${x} ${y} ${width} ${height}`} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      {Object.entries(result.paths).map(([key, path]) => (
        <path key={key} d={path} fill={preview.colors[key] ?? '#6b7a6f'} />
      ))}
      {result.silhouette ? <path className="map-preview-coast" d={result.silhouette} /> : null}
    </svg>
  );
}

export default MapPreview;
