import { GameButton } from './ui';
import StatisticsSeriesPicker from './StatisticsSeriesPicker';
import StatisticsStatesPresets from './StatisticsStatesPresets';

function StatisticsStateSelection({ simulationId, states, selectedIds, onChange, presets, hasSavedSelection, onForget, desk }) {
  const content = (
    <>
      <StatisticsSeriesPicker
        label="Države na grafikonu"
        items={states.map((state) => ({
          id: state.id,
          label: state.name,
          color: state.color ?? '#6b7a74',
          hint: state.isConfederation ? 'Konfederacija (zbir članica)' : undefined
        }))}
        selectedIds={selectedIds}
        onChange={onChange}
        presets={presets}
      />
      <StatisticsStatesPresets
        simulationId={simulationId}
        states={states}
        selectedIds={selectedIds}
        onApply={onChange}
      />
      <p className="stats-selection-persist ui-muted">
        {hasSavedSelection
          ? 'Posljednji izbor se pamti za ovu partiju (ostaje poslije osvježavanja).'
          : 'Prikazane su tvoja država i najjači suparnici po pokazatelju. Kad označiš države, izbor se čuva za ovu partiju.'}
        {hasSavedSelection ? (
          <>
            {' '}
            <GameButton variant="ghost" onClick={onForget}>Zaboravi posljednji</GameButton>
          </>
        ) : null}
      </p>
    </>
  );
  return desk ? (
    <details className="ks-statistics-picker">
      <summary>Države za poređenje · {selectedIds.length} od {states.length}</summary>
      {content}
    </details>
  ) : content;
}

export default StatisticsStateSelection;
