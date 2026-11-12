import { useState } from 'react';
import { Link } from 'react-router-dom';
import { citiesPath, statePath } from '../utils/cityEconomyUi';
import { buildCityKpis } from '../utils/cityPageUi';
import { occupationBadgeLabel, occupationTitle } from '../utils/cityOccupationUi';
import { resolveStateColor, resolveStateInitials } from '../utils/stateOverviewUi';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';
import Breadcrumbs from './Breadcrumbs';
import HeroKpiStrip from './HeroKpiStrip';

function CityRenameForm({ name, isRenaming, onRename, onCancel }) {
  const [draftName, setDraftName] = useState(name);
  return (
    <form
      className="city-rename-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onRename(draftName.trim())) onCancel();
      }}
    >
      <input
        type="text"
        value={draftName}
        maxLength={60}
        aria-label="Novo ime grada"
        onChange={(event) => setDraftName(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onCancel()}
        autoFocus
      />
      <button type="submit" className="button primary" disabled={isRenaming || draftName.trim() === ''}>
        {isRenaming ? 'Cuvanje...' : 'Sacuvaj'}
      </button>
      <button type="button" className="button ghost" onClick={onCancel}>Odustani</button>
    </form>
  );
}

// Zaglavlje stranice grada: identitet, akcije i kljucni pokazatelji (REQ-SW-214).
function CityHeader({ simulationId, simulationName, city, budget, isRenaming, onRename, isSettingCapital, onSetCapital }) {
  const [isEditing, setIsEditing] = useState(false);
  const canBecomeCapital = !city.isCapital && !city.isOccupied;
  const stateColor = resolveStateColor({ color: city.stateColor });
  const stateCitiesPath = `${statePath(simulationId, city.stateId)}?tab=cities&city=${city.id}`;

  return (
    <section className="entity-hero city-hero" style={{ '--hero-color': stateColor }}>
      <div className="entity-hero-top">
        <Breadcrumbs
          crumbs={buildSimulationCrumbs(simulationId, simulationName, 'cities', [
            { label: city.stateName, to: stateCitiesPath },
            { label: city.name }
          ])}
        />
        <div className="entity-hero-links">
          <Link to={stateCitiesPath} className="entity-hero-link">Drzava</Link>
          <Link to={citiesPath(simulationId)} className="entity-hero-link">Gradovi</Link>
          <Link to={`/simulations/${simulationId}/map`} className="entity-hero-link">Mapa</Link>
        </div>
      </div>
      <div className="entity-hero-identity">
        <span className="entity-hero-emblem" aria-hidden="true">{resolveStateInitials(city.name)}</span>
        <div className="entity-hero-title">
          {isEditing ? (
            <CityRenameForm name={city.name} isRenaming={isRenaming} onRename={onRename} onCancel={() => setIsEditing(false)} />
          ) : (
            <div className="entity-hero-name-row">
              <h1>{city.name}</h1>
              {city.isCapital ? <span className="entity-hero-badge">★ Glavni grad</span> : null}
              {city.isOccupied ? <span className="entity-hero-badge danger" title={occupationTitle(city)}>{occupationBadgeLabel(city)}</span> : null}
            </div>
          )}
          <div className="entity-hero-relation">
            <span>Grad drzave</span>
            <Link to={stateCitiesPath} className="entity-hero-chip">
              <span className="map-legend-swatch" style={{ background: stateColor }} />
              {city.stateName}
            </Link>
          </div>
        </div>
        {isEditing ? null : (
          <div className="entity-hero-actions">
            <button type="button" className="button secondary" onClick={() => setIsEditing(true)} title="Promeni ime grada">
              ✎ Preimenuj
            </button>
            {canBecomeCapital ? (
              <button
                type="button"
                className="button secondary"
                onClick={onSetCapital}
                disabled={isSettingCapital}
                title={`Proglasi ${city.name} glavnim gradom drzave ${city.stateName}`}
              >
                {isSettingCapital ? 'Cuvanje...' : '★ Glavni grad'}
              </button>
            ) : null}
          </div>
        )}
      </div>
      <HeroKpiStrip kpis={buildCityKpis(city, budget)} />
    </section>
  );
}

export default CityHeader;
