import { useState } from 'react';
import { useUiStyle } from '../../context/UiStyleContext';
import CreateSimulationCitiesStep from '../CreateSimulationCitiesStep';
import CreateSimulationPreviewStep from '../CreateSimulationPreviewStep';
import DecorEditorStep from '../map/DecorEditorStep';
import MapLayoutEditor from '../map/MapLayoutEditor';
import { GameButton } from '../ui';
import GeographyPaintEditor from './GeographyPaintEditor';
import MapEditorNationalitiesDesk from './MapEditorNationalitiesDesk';
import MapEditorNationalitiesStep from './MapEditorNationalitiesStep';
import MapEditorScenarioDesk from './MapEditorScenarioDesk';
import MapEditorScenarioStep from './MapEditorScenarioStep';
import MapEditorStatesDesk from './MapEditorStatesDesk';
import MapEditorStatesStep from './MapEditorStatesStep';

// Platno editora (REQ-SW-585): postojeći koraci čarobnjaka nad zajedničkim nacrtom mape; raspored je
// generator ili ručna geografija sa četkom (REQ-SW-594); Scenario (REQ-SW-607) zadaje početne vojske.
// Komandni sto (REQ-SW-1461) pamti izabranu državu kroz korake i uređuje samo nju.
// Jedina primarna radnja ekrana je "Sačuvaj" u gornjoj traci (REQ-SW-1060).
function MapEditorStepView({ stepKey, draft }) {
  const { editor, entries } = draft;
  const desk = useUiStyle() === 'komanda';
  const [pick, setPick] = useState('0');
  const deskProps = { draft, pick, onPick: setPick };
  if (stepKey === 'states') return desk ? <MapEditorStatesDesk {...deskProps} /> : <MapEditorStatesStep draft={draft} />;
  if (stepKey === 'layout' && draft.geography) return <GeographyPaintEditor draft={draft} />;
  if (stepKey === 'layout') {
    return (
      <div className="geo-layout-wrap">
        <div className="geo-freeze-bar">
          <span>Generisani kontinent. Za ručno crtanje granica, kopna i mora zamrzni trenutni raspored.</span>
          <GameButton size="small" onClick={draft.freezeGeography} disabled={!editor.result || !editor.isResultCurrent}
            title={editor.result && editor.isResultCurrent ? undefined : 'Sačekaj da se raspored izračuna'}>
            Ručno uređivanje (četka)
          </GameButton>
        </div>
        <MapLayoutEditor editor={editor} entries={entries} groups={draft.groups} />
      </div>
    );
  }
  if (stepKey === 'cities') {
    return (
      <CreateSimulationCitiesStep plans={draft.cityPlans} cityNames={draft.cityNames} cityMarkers={draft.cityMarkers} editor={editor}
        onCityNameChange={draft.renameCity} onCityMove={draft.moveCity}
        onCityPositionReset={draft.resetCity} onAllCityPositionsReset={draft.resetAllCities}
        onCityAdd={draft.addCity} onCityRemove={draft.removeLastCity} />
    );
  }
  if (stepKey === 'decor') {
    return (
      <DecorEditorStep result={editor.result} mapSeed={editor.state.seed}
        colorOf={(key) => editor.state.colors[key] ?? '#6b7a74'}
        nameOf={(key) => entries.find((entry) => entry.key === key)?.name ?? ''}
        cityMarkers={draft.cityMarkers} editor={draft.decorEditor} />
    );
  }
  if (stepKey === 'nationalities') return desk ? <MapEditorNationalitiesDesk {...deskProps} /> : <MapEditorNationalitiesStep draft={draft} />;
  if (stepKey === 'scenario') return desk ? <MapEditorScenarioDesk {...deskProps} /> : <MapEditorScenarioStep draft={draft} />;
  return <CreateSimulationPreviewStep simulationName={draft.name} startYear={draft.startYear} editor={editor} entries={entries} cityMarkers={draft.cityMarkers} />;
}

export default MapEditorStepView;
