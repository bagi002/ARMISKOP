import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { citiesPath, statePath } from '../utils/cityEconomyUi';
import { resolveMapReturnPath } from '../utils/mapReturnContext';
import { resolveDirectoryBackLink, resolvePeopleReturnPath, resolveStateReturnPath } from '../utils/cityReturnPath';
import { resolveStateDeskBackLink } from '../utils/stateDeskUi';
import { buildCityKpis } from '../utils/cityPageUi';
import { occupationBadgeLabel, occupationTitle } from '../utils/cityOccupationUi';
import { resolveStateColor, resolveStateInitials } from '../utils/stateOverviewUi';
import { toStatTiles } from '../utils/dossierUi';
import DossierHeader from './dossier/DossierHeader';
import CityDeskHeader from './city/CityDeskHeader';
import StateOwnerChip from './StateOwnerChip';
import { Chip, GameButton } from './ui';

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
      <GameButton type="submit" variant="primary" size="small" disabled={isRenaming || draftName.trim() === ''}>
        {isRenaming ? 'Čuvanje…' : 'Sačuvaj'}
      </GameButton>
      <GameButton variant="ghost" size="small" onClick={onCancel}>Odustani</GameButton>
    </form>
  );
}

// Dosije grada (REQ-SW-214, REQ-SW-587): traka u boji drzave, identitet, akcije i pokazatelji kao StatTile.
// confederation (REQ-SW-481): konfederacija drzave grada; uz drzavu se prikazuje i link ka njoj.
function CityHeader({ simulationId, simulationName, city, confederation = null, budget, isRenaming, onRename, isSettingCapital, onSetCapital, desk = false, tabs = null }) {
  const [isEditing, setIsEditing] = useState(false);
  const canBecomeCapital = !city.isCapital && !city.isOccupied;
  const stateColor = resolveStateColor({ color: city.stateColor });
  const [searchParams] = useSearchParams();
  // Povratak na karticu Gradovi sa filterima sa kojih je grad otvoren (REQ-SW-511), inace kartica Gradovi.
  const citiesTabPath = (stateId) => resolveStateReturnPath(searchParams, simulationId, stateId, city.id)
    ?? `${statePath(simulationId, stateId)}?tab=cities&city=${city.id}`;
  const stateCitiesPath = citiesTabPath(city.stateId);
  const confederationPath = confederation ? citiesTabPath(confederation.id) : null;

  const badges = (
    <>
      {city.isCapital ? <Chip tone="gold">★ Glavni grad</Chip> : null}
      {city.isOccupied ? <Chip tone="red" title={occupationTitle(city)}>{occupationBadgeLabel(city)}</Chip> : null}
    </>
  );
  const relation = (
    <>
      <span>Grad države</span>
      <Link to={stateCitiesPath} className="dossier-member">
        <span className="map-legend-swatch" style={{ background: stateColor }} />
        {city.stateName}
      </Link>
      <StateOwnerChip stateId={city.stateId} />
      {confederation ? (
        <>
          <span>u konfederaciji</span>
          <Link to={confederationPath} className="dossier-member">
            <span className="map-legend-swatch" style={{ background: resolveStateColor({ color: confederation.color }) }} />
            {confederation.name}
          </Link>
        </>
      ) : null}
    </>
  );
  const peoplePath = resolvePeopleReturnPath(searchParams, simulationId, city.stateId)
    ?? (confederation ? resolvePeopleReturnPath(searchParams, simulationId, confederation.id) : null);
  // Registar iz kojeg je grad otvoren: gradovi na svom linku, univerziteti i fabrike kao zaseban povratak (REQ-SW-1194).
  const backLink = resolveDirectoryBackLink(searchParams, simulationId);
  const stateBack = resolveStateDeskBackLink(searchParams, simulationId, [city.stateId, confederation?.id], city.id);
  const fromCities = backLink?.directory === 'cities';
  const links = (
    <>
      {backLink && !fromCities ? <Link to={backLink.to}>{backLink.label}</Link> : null}
      {stateBack ? <Link to={stateBack.to}>{stateBack.label}</Link>
        : peoplePath ? <Link to={peoplePath}>Nazad na Narod</Link> : null}
      {desk ? null : <Link to={stateCitiesPath}>Država</Link>}
      {confederationPath && !desk ? <Link to={confederationPath}>Konfederacija</Link> : null}
      <Link to={fromCities ? backLink.to : citiesPath(simulationId)}>Gradovi</Link>
      <Link to={resolveMapReturnPath(searchParams, simulationId) ?? `/simulations/${simulationId}/map`}>Mapa</Link>
    </>
  );
  const actions = isEditing ? null : (
    <>
      <GameButton size="small" onClick={() => setIsEditing(true)} title="Promijeni ime grada">✎ Preimenuj</GameButton>
      {canBecomeCapital ? (
        <GameButton size="small" onClick={onSetCapital} disabled={isSettingCapital} title={`Proglasi ${city.name} glavnim gradom države ${city.stateName}`}>
          {isSettingCapital ? 'Čuvanje…' : '★ Glavni grad'}
        </GameButton>
      ) : null}
    </>
  );

  const tiles = toStatTiles(buildCityKpis(city, budget));
  const nameEditor = isEditing
    ? <CityRenameForm name={city.name} isRenaming={isRenaming} onRename={onRename} onCancel={() => setIsEditing(false)} />
    : null;

  if (desk) {
    return <CityDeskHeader name={city.name} color={stateColor} budget={tiles[0]}
      unemployment={tiles.find(({ key }) => key === 'unemployment')} badges={badges} relation={relation}
      links={links} actions={actions} nameEditor={nameEditor} tabs={tabs} />;
  }

  return (
    <DossierHeader
      color={stateColor}
      emblem={resolveStateInitials(city.name)}
      eyebrow={`${simulationName} · Dosije grada`}
      title={city.name}
      badges={badges}
      titleSlot={nameEditor}
      relation={relation}
      links={links}
      actions={actions}
      tiles={tiles}
    />
  );
}

export default CityHeader;
