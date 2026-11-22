import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { fetchMapTemplate } from '../api/mapsApi';
import MapEditorWorkspace from '../components/mapeditor/MapEditorWorkspace';
import { EmptyState, LoadingState, GameButton } from '../components/ui';
import { deriveMapName, emptyMapDraft, templateToDraft } from '../utils/mapDraftUi';

function useEditorTemplate(mapId, savedTemplate) {
  const [record, setRecord] = useState({ status: mapId ? 'loading' : 'ready', map: null, error: '' });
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
  }, [mapId, savedTemplate]);
  return record;
}

function buildInitialDraft(map, isBuiltin) {
  if (!map) return { ...emptyMapDraft(), isSaved: false };
  const draft = templateToDraft(map.template);
  return isBuiltin ? { ...draft, name: deriveMapName(map.name), isSaved: false } : { ...draft, isSaved: true };
}

// Editor mapa (REQ-SW-585): /maps/new i /maps/:mapId/edit, alat preko cijelog ekrana bez ljuske partije.
// Postojeca mapa moze biti osnova nove: ugradjena se uvijek cuva kao nova, moja i preko "Sacuvaj kao novu".
function MapEditorPage() {
  const { mapId = null } = useParams();
  const location = useLocation();
  const record = useEditorTemplate(mapId, location.state?.savedTemplate ?? null);

  if (record.status === 'loading') return <div className="me-root me-center"><LoadingState message="Ucitavanje mape..." /></div>;
  if (record.status === 'error') {
    return (
      <div className="me-root me-center">
        <EmptyState title="Mapa nije dostupna" message={record.error} action={<GameButton to="/maps">Nazad na mape</GameButton>} />
      </div>
    );
  }
  // Ugradjena mapa je osnova: izmjene se cuvaju kao nova moja mapa, original se ne dira.
  const isBuiltin = record.map?.source === 'builtin';
  const initial = buildInitialDraft(record.map, isBuiltin);
  return (
    <MapEditorWorkspace key={mapId ?? 'new'} mapId={isBuiltin ? null : mapId} initial={initial}
      basedOn={isBuiltin ? record.map.name : null} />
  );
}

export default MapEditorPage;
