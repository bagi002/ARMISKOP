import { useEffect, useMemo } from 'react';
import useMapLayoutEditor from '../../hooks/useMapLayoutEditor';
import useSimulationMapRecord from '../../hooks/useSimulationMapRecord';
import { memberLayoutKey, shadeColor, subdivisionSeed } from '../../utils/mapEngine.js';
import MapLayoutEditor from './MapLayoutEditor';
import LoadingState from '../ui/LoadingState';

function buildSubdivision(record, stateId) {
  if (!record?.map) return null;
  const { map } = record;
  const cells = map.landCells.filter((cell, local) => map.holders[local] === stateId);
  return cells.length > 0 ? { cols: map.cols, rows: map.rows, cells, seed: subdivisionSeed(map.seed, stateId) } : null;
}

function SplitEditor({ subdivision, members, baseColor, onLayoutChange }) {
  const entries = useMemo(() => members.map((member, index) => ({
    key: memberLayoutKey(index),
    name: member.name || `Clanica ${index + 1}`,
    km2: member.territoryKm2,
    groupKey: null
  })), [members]);
  const defaultColors = useMemo(
    () => Object.fromEntries(entries.map((entry, index) => [entry.key, shadeColor(baseColor, index, entries.length)])),
    [entries, baseColor]
  );
  const editor = useMapLayoutEditor({ entries, initialColors: defaultColors, mode: 'subdivision', subdivision });
  const { mergeDefaultColors } = editor.actions;

  useEffect(() => mergeDefaultColors(defaultColors), [defaultColors, mergeDefaultColors]);
  useEffect(() => {
    onLayoutChange({ anchors: editor.state.anchors, colors: editor.state.colors });
  }, [editor.state.anchors, editor.state.colors, onLayoutChange]);

  return <MapLayoutEditor editor={editor} entries={entries} allowWishes={false} allowNewShape={false} />;
}

// Podela teritorije drzave na clanice nove konfederacije, istim alatom kao
// raspored drzava. Bez mape simulacije komponenta se ne prikazuje.
function ConfederationSplitMap({ simulationId, stateId, baseColor, members, onLayoutChange }) {
  const { status, record } = useSimulationMapRecord(simulationId);
  const subdivision = useMemo(() => buildSubdivision(record, stateId), [record, stateId]);
  const territorial = members.filter((member) => member.territoryKm2 > 0);

  if (status === 'loading') return <LoadingState message="Ucitavanje mape..." />;
  if (status !== 'ready' || !subdivision) return null;

  return (
    <section className="confederation-split-map">
      <div className="map-panel-header">
        <h3>Raspored clanica na mapi</h3>
        <span className="muted-text">Clanice dele teritoriju koju drzava trenutno drzi.</span>
      </div>
      {territorial.length === 0 ? (
        <p className="map-panel-hint">Unesi teritoriju clanica da bi ih rasporedio na mapi.</p>
      ) : (
        <SplitEditor subdivision={subdivision} members={members} baseColor={baseColor} onLayoutChange={onLayoutChange} />
      )}
    </section>
  );
}

export default ConfederationSplitMap;
