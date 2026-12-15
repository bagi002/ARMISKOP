import MapPreview from './MapPreview';

function ScenarioTilePreview({ mapId, version, comingSoon }) {
  const preview = <MapPreview mapId={mapId} version={version} />;
  if (!comingSoon) return preview;
  return (
    <span className="mm-scenario-preview">
      {preview}
      <span className="mm-scenario-ribbon">Uskoro</span>
    </span>
  );
}

export default ScenarioTilePreview;
