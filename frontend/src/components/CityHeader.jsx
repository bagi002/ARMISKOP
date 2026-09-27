import { useState } from 'react';
import { Link } from 'react-router-dom';
import { citiesPath, formatEur, statePath } from '../utils/cityEconomyUi';
import { occupationBadgeLabel, occupationTitle } from '../utils/cityOccupationUi';

function CityHeader({ simulationId, simulationName, city, stateBudget, isRenaming, onRename, isSettingCapital, onSetCapital }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(city.name);

  const startEditing = () => {
    setDraftName(city.name);
    setIsEditing(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (await onRename(draftName.trim())) setIsEditing(false);
  };

  return (
    <section className="hero-card city-header">
      <div className="city-header-main">
        <nav className="city-breadcrumb muted-text" aria-label="Putanja">
          <Link to={`/simulations/${simulationId}`}>{simulationName}</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/simulations/${simulationId}/states`}>Drzave</Link>
          <span aria-hidden="true">/</span>
          <Link to={statePath(simulationId, city.stateId)}>{city.stateName}</Link>
          <span aria-hidden="true">/</span>
          <span>{city.name}</span>
        </nav>
        {isEditing ? (
          <form className="city-rename-form" onSubmit={submit}>
            <input
              type="text"
              value={draftName}
              maxLength={60}
              aria-label="Novo ime grada"
              onChange={(event) => setDraftName(event.target.value)}
              onKeyDown={(event) => event.key === 'Escape' && setIsEditing(false)}
              autoFocus
            />
            <button type="submit" className="button primary" disabled={isRenaming || draftName.trim() === ''}>
              {isRenaming ? 'Cuvanje...' : 'Sacuvaj'}
            </button>
            <button type="button" className="button ghost" onClick={() => setIsEditing(false)}>Odustani</button>
          </form>
        ) : (
          <div className="city-title-row">
            <h1>{city.name}</h1>
            {city.isCapital ? <span className="city-rank-badge capital">Glavni grad</span> : null}
            {city.isOccupied ? <span className="city-rank-badge warning" title={occupationTitle(city)}>{occupationBadgeLabel(city)}</span> : null}
            <button type="button" className="button ghost city-rename-button" onClick={startEditing} title="Promeni ime grada">
              ✎ Preimenuj
            </button>
            {!city.isCapital && !city.isOccupied ? (
              <button
                type="button"
                className="button ghost city-rename-button"
                onClick={onSetCapital}
                disabled={isSettingCapital}
                title={`Proglasi ${city.name} glavnim gradom drzave ${city.stateName}`}
              >
                {isSettingCapital ? 'Cuvanje...' : '★ Proglasi glavnim gradom'}
              </button>
            ) : null}
          </div>
        )}
        <Link to={statePath(simulationId, city.stateId)} className="economy-state-name">
          <span className="map-legend-swatch" style={{ background: city.stateColor ?? '#6b7a74' }} />
          {city.stateName}
        </Link>
      </div>
      <div className="city-header-side">
        <div className="city-budget-chip" title="Drzava vlasnik placa sva ulaganja u ovaj grad">
          <span className="muted-text">Budzet drzave</span>
          <strong>{formatEur(stateBudget)}</strong>
        </div>
        <div className="hero-actions">
          <Link to={statePath(simulationId, city.stateId)} className="button secondary">Drzava</Link>
          <Link to={citiesPath(simulationId)} className="button secondary">Gradovi</Link>
          <Link to={`/simulations/${simulationId}/map`} className="button secondary">Mapa</Link>
        </div>
      </div>
    </section>
  );
}

export default CityHeader;
