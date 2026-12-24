import { useState } from 'react';
import useOrderPreview from '../../hooks/useOrderPreview';
import { resolveMapPickOptions } from '../../utils/mapScreenUi';
import CanvasMapFrame from './CanvasMapFrame';
import MapUnitContextMenu from './MapUnitContextMenu';

function LiveMapCanvas({ simulationId = null, record, scene, view, selection, highlightKey, selectedForRenderer, setHighlightKey, mapUnits,
  handleMapClick, selectInBox, handleContextMenu, focus, camera, saveCamera, zone, menu, menuStateIds, closeMenu, children }) {
  const showUnits = view.areUnitsVisible;
  const [target, setTarget] = useState(null);
  const orderPreview = useOrderPreview({ simulationId, mapUnits, target, ownStateIds: menuStateIds });
  return (
    <CanvasMapFrame
      scene={scene}
      fitKey={`${record.map.seed}|${record.map.landCells.length}`}
      className="simulation-map-frame"
      ariaLabel="Politička mapa simulacije. Države i gradove možeš izabrati i tastaturom preko dugmeta Pronađi na traci alata."
      highlightKey={highlightKey ?? (selection?.kind === 'state' ? selection.stateKey : null)}
      showCities={view.areCitiesVisible}
      showDecor={view.areDetailsVisible}
      showCityBorders={view.areCityBordersVisible}
      onSelect={handleMapClick}
      onHoverChange={(next) => { setTarget(next); setHighlightKey(next?.kind === 'state' ? next.stateKey : null); }}
      describeTarget={() => orderPreview}
      overlay={showUnits ? mapUnits.overlay : null}
      selectedUnitIds={selectedForRenderer}
      onBoxSelect={showUnits ? selectInBox : null}
      onContextMenu={showUnits ? handleContextMenu : null}
      focus={focus}
      initialCamera={camera}
      onCameraChange={saveCamera}
      airRangePoints={showUnits ? mapUnits.airRangePoints : null}
      zone={zone}
      pickOptions={(interaction) => resolveMapPickOptions(mapUnits, interaction)}
    >
      {children}
      {showUnits ? <MapUnitContextMenu menu={menu} ownStateIds={menuStateIds} airborneOnly={mapUnits.isAirOnly}
        hasAir={mapUnits.hasAir} onAction={mapUnits.issue} onClose={closeMenu} /> : null}
    </CanvasMapFrame>
  );
}

export default LiveMapCanvas;
