import MapEditorWorkspace from '../components/mapeditor/MapEditorWorkspace';
import { StyleScope } from '../components/komanda';
import { ErrorState, GameButton, LoadingState } from '../components/ui';
import useMapEditorSession from '../hooks/useMapEditorSession';
import useUiModule from '../hooks/useUiModule';
import { deriveMapName, emptyMapDraft, templateToDraft } from '../utils/mapDraftUi';

function buildInitialDraft(map, isBuiltin) {
  if (!map) return emptyMapDraft();
  const draft = templateToDraft(map.template);
  return isBuiltin ? { ...draft, name: deriveMapName(map.name) } : draft;
}

// Editor mapa (REQ-SW-585, REQ-SW-1060): /maps/new i /maps/:mapId/edit iz kataloga "Scenariji", alat preko
// cijelog ekrana bez ljuske partije, u Komandnom stolu (REQ-SW-1461). Ugrađena mapa se uvijek čuva kao nova, moja i preko
// "Sačuvaj kao novu". Mapa koja se ne učita ima "Pokušaj ponovo" i put nazad u katalog.
function MapEditorPage() {
  const desk = useUiModule('mapEditor');
  const { mapId, sessionKey, ...record } = useMapEditorSession();

  if (record.status === 'loading') return <StyleScope active={desk} className="me-root me-center"><LoadingState message="Učitavanje mape…" /></StyleScope>;
  if (record.status === 'error') {
    return (
      <StyleScope active={desk} className="me-root me-center">
        <ErrorState title="Mapa nije učitana" message={`${record.error} Mapa u katalogu nije promijenjena.`} onRetry={record.retry}
          action={<GameButton variant="ghost" to="/maps">Nazad na scenarije</GameButton>} />
      </StyleScope>
    );
  }
  // Ugrađena mapa je osnova: izmjene se čuvaju kao nova moja mapa, original se ne dira.
  // Poslije čuvanja adresa nosi ID nove mape, pa osnova više ne važi.
  const isBuiltin = record.map?.source === 'builtin' && record.map.id === mapId;
  const initial = buildInitialDraft(record.map, isBuiltin);
  return (
    <MapEditorWorkspace key={sessionKey} sessionKey={sessionKey} mapId={isBuiltin ? null : mapId} initial={initial}
      basedOn={isBuiltin ? record.map.name : null} />
  );
}

export default MapEditorPage;
