import StateFieldset from './StateFieldset';
import CreateSimulationPlayersSection from './CreateSimulationPlayersSection';

function CreateSimulationDetailsStep({ simulationName, startYear, states, multiplayer, onNameChange, onYearChange, onStateChange, onDeleteState }) {
  return (
    <>
      <div className="form-grid">
        <label>
          Naziv simulacije
          <input
            type="text"
            value={simulationName}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder="npr. Balkanski balans 2030"
            required
          />
        </label>
        <label>
          Pocetna godina
          <input
            type="number"
            min="1900"
            max="2500"
            value={startYear}
            onChange={(event) => onYearChange(event.target.value)}
            required
          />
        </label>
      </div>

      <div className="states-section">
        <div className="states-section-header">
          <h3>Drzave</h3>
          <p className="muted-text">Novo polje se pojavljuje automatski nakon popunjavanja prethodne drzave.</p>
        </div>

        {states.map((stateDraft, index) => (
          <StateFieldset
            key={`state-${index}`}
            index={index}
            stateDraft={stateDraft}
            onChange={onStateChange}
            onDelete={onDeleteState}
            canDelete={states.length > 1}
          />
        ))}
      </div>

      <CreateSimulationPlayersSection multiplayer={multiplayer} states={states} onStateChange={onStateChange} />
    </>
  );
}

export default CreateSimulationDetailsStep;
