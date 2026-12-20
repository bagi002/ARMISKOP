import { useEffect, useState } from 'react';
import { fetchMapCatalog } from '../../api/mapsApi';
import { findScenarioForGame, resolveScenarioStatus } from '../../utils/libraryUi';
import MapPreview from '../maps/MapPreview';

// Stvarna početna karta scenarija, iz istog kataloga i šablona kao u Biblioteci.
function MenuScenarioMap({ simulation }) {
  const [maps, setMaps] = useState(null);
  useEffect(() => {
    let active = true;
    fetchMapCatalog().then((catalog) => active && setMaps(catalog)).catch(() => active && setMaps([]));
    return () => { active = false; };
  }, []);
  const savedMap = findScenarioForGame(simulation, maps);
  const scenario = savedMap ?? maps?.find((map) => map.source !== 'custom' && resolveScenarioStatus(map).canStart)
    ?? maps?.find((map) => resolveScenarioStatus(map).canStart);
  return (
    <figure className="ks-entry-map" aria-label="Početna karta scenarija">
      {scenario ? (
        <>
          <MapPreview key={scenario.id} mapId={scenario.id} version={scenario.updatedAt} />
          <figcaption><strong>{scenario.name}</strong><span>Početna karta scenarija</span></figcaption>
        </>
      ) : <figcaption>{maps === null ? 'Učitavanje karte…' : 'Pregled karte nije dostupan'}</figcaption>}
    </figure>
  );
}

export default MenuScenarioMap;
