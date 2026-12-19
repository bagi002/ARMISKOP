import { useCallback, useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { fetchMapTemplate } from '../api/mapsApi';
import MapEditorWorkspace from '../components/mapeditor/MapEditorWorkspace';
import { ErrorState, GameButton, LoadingState } from '../components/ui';
import { deriveMapName, emptyMapDraft, templateToDraft } from '../utils/mapDraftUi';

function useEditorTemplate(mapId, savedTemplate) {
  const [record, setRecord] = useState({ status: mapId ? 'loading' : 'ready', map: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!mapId) return setRecord({ status: 'ready', map: null, error: '' });
    if (savedTemplate?.id === mapId) return setRecord({ status: 'ready', map: { id: mapId, source: 'custom', template: savedTemplate }, error: '' });
    let active = true;
    setRecord({ status: 'loading', map: null, error: '' });
    fetchMapTemplate(mapId)
      .then((map) => active && setRecord({ status: 'ready', map, error: '' }))
      .catch((error) => active && setRecord({ status: 'error', map: null, error: error.message }));
    return () => {
      active = false;
    };
  }, [mapId, savedTemplate, attempt]);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...record, retry };
}

function buildInitialDraft(map, isBuiltin) {
  if (!map) return { ...emptyMapDraft(), isSaved: false };
  const draft = templateToDraft(map.template);
  return isBuiltin ? { ...draft, name: deriveMapName(map.name), isSaved: false } : { ...draft, isSaved: true };
}

// Editor mapa (REQ-SW-585, REQ-SW-1060): /maps/new i /maps/:mapId/edit iz kataloga "Scenariji", alat preko
// cijelog ekrana bez ljuske partije, u varijanti Atlas. Ugrađena mapa se uvijek čuva kao nova, moja i preko
// "Sačuvaj kao novu". Mapa koja se ne učita ima "Pokušaj ponovo" i put nazad u katalog.
function MapEditorPage() {
  const { mapId = null } = useParams();
  const location = useLocation();
  const record = useEditorTemplate(mapId, location.state?.savedTemplate ?? null);

  if (record.status === 'loading') return <div className="me-root me-center"><LoadingState message="Učitavanje mape…" /></div>;
  if (record.status === 'error') {
    return (
      <div className="me-root me-center">
        <ErrorState title="Mapa nije učitana" message={`${record.error} Mapa u katalogu nije promijenjena.`} onRetry={record.retry}
          action={<GameButton variant="ghost" to="/maps">Nazad na scenarije</GameButton>} />
      </div>
    );
  }
  // Ugrađena mapa je osnova: izmjene se čuvaju kao nova moja mapa, original se ne dira.
  const isBuiltin = record.map?.source === 'builtin';
  const initial = buildInitialDraft(record.map, isBuiltin);
  return (
    <MapEditorWorkspace key={mapId ?? 'new'} mapId={isBuiltin ? null : mapId} initial={initial}
      basedOn={isBuiltin ? record.map.name : null} />
  );
}

export default MapEditorPage;
