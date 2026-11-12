import { DECOR_PARAMS } from '../../utils/mapEngine.js';
import { countEdits, removeFeature, setParam, updateManualRiver } from '../../utils/decorEditor/decorEditorEdits.js';

// Lijevi panel koraka "Detalji mape" (REQ-SW-343, REQ-SW-344): parametri, alati i izabrana rijeka.
const DECOR_TOOLS = [
  { key: 'select', label: 'Uredi rijeku', hint: 'Klikni rijeku, pa prevuci tacke. Klik na liniju dodaje tacku.' },
  { key: 'river', label: 'Nacrtaj rijeku', hint: 'Drzi lijevo dugme i crtaj od izvora ka usucu.' },
  { key: 'lake', label: 'Jezero', hint: 'Klik dodaje jezero izabrane velicine.' },
  { key: 'forestAdd', label: 'Suma +', hint: 'Prevlacenjem dodaj sumu.' },
  { key: 'forestErase', label: 'Suma −', hint: 'Prevlacenjem obrisi sumu.' },
  { key: 'road', label: 'Put', hint: 'Klikni prvi, pa drugi grad da ih povezes putem.' },
  { key: 'erase', label: 'Gumica', hint: 'Klik brise rijeku, jezero ili put (crveno istaknut).' }
];

function formatParam(key, value) {
  if (key === 'railwayPopulation') return `${Number(value).toLocaleString('sr-RS')}`;
  if (key === 'forestShare' || key === 'lakeShare') return `${Math.round(value * 100)}%`;
  return Number(value).toLocaleString('sr-RS', { maximumFractionDigits: 2 });
}

function DecorEditorPanel({ editor, toolKey, onToolChange, brushSize, onBrushSizeChange, lakeSize, onLakeSizeChange, selectedRiver, onSelect }) {
  const { settings } = editor;
  const editCount = countEdits(settings);

  return (
    <aside className="decor-editor-panel">
      <div className="decor-editor-actions">
        <button type="button" className="button secondary" onClick={editor.newLook} title="Novi raspored rijeka i suma (rucne izmjene ostaju)">Novi izgled</button>
        <button type="button" className="button ghost" onClick={editor.undo} disabled={!editor.canUndo} title="Ctrl+Z">Ponisti</button>
        <button type="button" className="button ghost" onClick={editor.redo} disabled={!editor.canRedo} title="Ctrl+Y">Ponovi</button>
        <button type="button" className="button ghost" onClick={editor.reset}>Podrazumijevano</button>
      </div>

      <fieldset className="decor-editor-params">
        <legend>Parametri</legend>
        {Object.entries(DECOR_PARAMS).map(([key, spec]) => (key === 'roadExtraLinks' ? (
          <label key={key} className="decor-editor-check">
            <input type="checkbox" checked={Boolean(settings.params[key])}
              onChange={(event) => editor.commit((current) => setParam(current, key, event.target.checked ? 1 : 0))} />
            {spec.label}
          </label>
        ) : (
          <label key={key}>
            <span>{spec.label}: <strong>{formatParam(key, settings.params[key])}</strong></span>
            <input type="range" min={spec.min} max={spec.max} step={spec.step} value={settings.params[key]}
              onChange={(event) => editor.commit((current) => setParam(current, key, Number(event.target.value)))} />
          </label>
        )))}
      </fieldset>

      <fieldset className="decor-editor-tools">
        <legend>Alati (Shift + prevlacenje pomjera mapu)</legend>
        <div className="decor-editor-tool-grid" role="radiogroup" aria-label="Alat">
          {DECOR_TOOLS.map((tool) => (
            <button key={tool.key} type="button" role="radio" aria-checked={toolKey === tool.key}
              className={toolKey === tool.key ? 'active' : ''} onClick={() => onToolChange(tool.key)} title={tool.hint}>
              {tool.label}
            </button>
          ))}
        </div>
        {toolKey === 'forestAdd' || toolKey === 'forestErase' ? (
          <label>
            <span>Velicina cetke: <strong>{brushSize}</strong></span>
            <input type="range" min={1} max={5} step={1} value={brushSize} onChange={(event) => onBrushSizeChange(Number(event.target.value))} />
          </label>
        ) : null}
        {toolKey === 'lake' ? (
          <label>
            <span>Velicina jezera: <strong>{lakeSize.toFixed(1)}</strong></span>
            <input type="range" min={0.5} max={3} step={0.1} value={lakeSize} onChange={(event) => onLakeSizeChange(Number(event.target.value))} />
          </label>
        ) : null}
      </fieldset>

      {selectedRiver ? (
        <fieldset className="decor-editor-selection">
          <legend>Rijeka {selectedRiver.name}</legend>
          {selectedRiver.isManual ? (
            <label>
              Ime rijeke
              <input type="text" maxLength={40} value={selectedRiver.name}
                onChange={(event) => editor.commit((current) => updateManualRiver(current, selectedRiver.key, { name: event.target.value }))} />
            </label>
          ) : <p className="muted-text">Generisana rijeka: pomjeri bilo koju tacku i postaje rucna (onda joj mozes dati ime).</p>}
          <button type="button" className="button secondary" onClick={() => {
            editor.commit((current) => removeFeature(current, { kind: 'river', item: selectedRiver }));
            onSelect(null);
          }}>Obrisi rijeku</button>
        </fieldset>
      ) : null}

      <p className="muted-text">Rucnih izmjena: {editCount}. Detalji su samo izgled i ne uticu na igru.</p>
    </aside>
  );
}

export { DECOR_TOOLS };
export default DecorEditorPanel;
