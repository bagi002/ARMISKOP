import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { citiesPath, statePath } from '../utils/cityEconomyUi';
import { resolveStateReturnPath } from '../utils/cityReturnPath';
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
// confederation (REQ-SW-481): konfederacija drzave grada; uz drzavu se prikazuje i link ka njoj.
function CityHeader({ simulationId, simulationName, city, confederation = null, budget, isRenaming, onRename, isSettingCapital, onSetCapital }) {
  const [isEditing, setIsEditing] = useState(false);
  const canBecomeCapital = !city.isCapital && !city.isOccupied;
  const stateColor = resolveStateColor({ color: city.stateColor });
  const [searchParams] = useSearchParams();
  // Povratak na karticu Gradovi sa filterima sa kojih je grad otvoren (REQ-SW-511), inace kartica Gradovi.
  const citiesTabPath = (stateId) => resolveStateReturnPath(searchParams, simulationId, stateId, city.id)
    ?? `${statePath(simulationId, stateId)}?tab=cities&city=${city.id}`;
  const stateCitiesPath = citiesTabPath(city.stateId);
  const confederationPath = confederation ? citiesTabPath(confederation.id) : null;

  return (
    <section className="entity-hero city-hero" style={{ '--hero-color': stateColor }}>
      <div className="entity-hero-top">
        <Breadcrumbs
          crumbs={buildSimulationCrumbs(simulationId, simulationName, 'cities', [
            ...(confederation ? [{ label: confederation.name, to: confederationPath }] : []),
            { label: city.stateName, to: stateCitiesPath },
            { label: city.name }
          ])}
        />
        <div className="entity-hero-links">
          <Link to={stateCitiesPath} className="entity-hero-link">Drzava</Link>
          {confederationPath ? <Link to={confederationPath} className="entity-hero-link">Konfederacija</Link> : null}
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
            {confederation ? (
              <>
                <span>u konfederaciji</span>
                <Link to={confederationPath} className="entity-hero-chip">
                  <span className="map-legend-swatch" style={{ background: resolveStateColor({ color: confederation.color }) }} />
                  {confederation.name}
                </Link>
              </>
            ) : null}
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
