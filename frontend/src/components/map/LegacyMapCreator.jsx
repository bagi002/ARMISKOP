import { useMemo, useState } from 'react';
import useMapLayoutEditor from '../../hooks/useMapLayoutEditor';
import { createSimulationMap } from '../../api/simulationMapApi';
import { formatMapKm2 } from '../../utils/mapUi.js';
import MapLayoutEditor from './MapLayoutEditor';
import { GameButton } from '../ui';


function buildLegacyModel(states) {
  const entries = states.filter((state) => !state.isConfederation && state.territoryKm2 > 0).map((state) => ({
    key: String(state.id),
    name: state.name,
    km2: state.territoryKm2,
    groupKey: state.confederationId === null ? null : String(state.confederationId)
  }));
  const groups = states.filter((state) => state.isConfederation).map((state) => ({ key: String(state.id), name: state.name }));
  const colors = Object.fromEntries(states.map((state) => [String(state.id), state.color]));
  return { entries, groups, colors };
}

// "Napravi mapu" za postojecu simulaciju: isti korak rasporeda, a server pre
// upisa pravi rezervnu kopiju baze.
function LegacyMapCreator({ simulationId, states, onCreated }) {
  const model = useMemo(() => buildLegacyModel(states), [states]);
  const editor = useMapLayoutEditor({ entries: model.entries, initialColors: model.colors });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const totalKm2 = model.entries.reduce((sum, entry) => sum + entry.km2, 0);
  const ready = Boolean(editor.result) && editor.isResultCurrent && !editor.isComputing;

  const handleCreate = async () => {
    setIsSaving(true);
    setError('');
    try {
      const record = await createSimulationMap(simulationId, {
        seed: editor.state.seed,
        anchors: editor.state.anchors,
        colors: editor.state.colors
      });
      onCreated(record);
    } catch (createError) {
      setError(createError.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (model.entries.length === 0) {
    return <p className="muted-text">Nijedna država nema teritoriju, pa mapa još ne može da se napravi.</p>;
  }

  return (
    <div className="legacy-map-creator">
      <div className="map-info-banner">
        <strong>Raspored država na mapi</strong>
        <p>
          Kontinent ima {formatMapKm2(totalKm2)} (zbir trenutnih teritorija). Prije upisa se pravi rezervna kopija baze.
          Aktivne bitke dobijaju podrazumijevani dio granice, a teritorija već osvojena u aktivnim ratovima biće srafirana.
        </p>
      </div>
      <MapLayoutEditor editor={editor} entries={model.entries} groups={model.groups} />
      <div className="form-actions">
        <GameButton variant="primary" onClick={handleCreate} disabled={!ready || isSaving}>
          {isSaving ? 'Pravim mapu...' : 'Napravi mapu'}
        </GameButton>
      </div>
      {error ? <p className="form-message error">{error}</p> : null}
    </div>
  );
}

export default LegacyMapCreator;
