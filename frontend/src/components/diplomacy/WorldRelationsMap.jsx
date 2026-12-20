import { useId, useMemo } from 'react';
import useMapPreview from '../../hooks/useMapPreview';
import {
  buildWorldRelationsMap, listWorldRelations, RELATION_SIGN_LABELS, resolveWorldRelationState, worldRelationsMapLabels
} from '../../utils/worldRelationsMapUi';
import { EmptyState, GameButton, ViewState } from '../ui';

function WorldPoliticalMap({ map, states, selected, rows, onSelect }) {
  const accessible = useMemo(() => new Map(states.map((state) => [String(state.id), state])), [states]);
  const relations = new Map(rows.map((row) => [String(row.id), row]));
  const labels = worldRelationsMapLabels(map, states, selected.id);
  return (
    <svg viewBox={map.viewBox.join(' ')} className="ks-world-map-svg" role="group" aria-label="Izaberi državu na karti">
      {Object.entries(map.paths).map(([id, path]) => {
        const state = accessible.get(id);
        const active = String(selected.id) === id;
        const relation = relations.get(id);
        const tone = active ? 'selected' : relation?.tone ?? 'outside';
        const name = active ? `${state.name}, izabrana država` : relation ? `${state.name}, ${relation.label.toLowerCase()} odnos ${relation.score}` : state?.name;
        const handleKey = (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          onSelect(state.id);
        };
        return (
          <path key={id} className={`ks-world-region tone-${tone}`} d={path}
            role={state ? 'button' : undefined} aria-label={name}
            aria-pressed={state ? active : undefined} tabIndex={state ? 0 : undefined}
            onClick={state ? () => onSelect(state.id) : undefined} onKeyDown={state ? handleKey : undefined}
            vectorEffect="non-scaling-stroke">
            {name ? <title>{name}</title> : null}
          </path>
        );
      })}
      {labels.map(({ id, text, x, y, fontSize }) => (
        <text key={id} x={x} y={y} fontSize={fontSize} className="ks-world-map-label"
          textAnchor="middle" dominantBaseline="central" aria-hidden="true" vectorEffect="non-scaling-stroke">{text}</text>
      ))}
    </svg>
  );
}

function WorldRelationsReport({ states, selected, rows, hasTerritory, onSelect, stateHref }) {
  const selector = useId();
  return (
    <aside className="ks-plate ks-world-map-report" aria-label="Odnosi izabrane države">
      <div className="ks-world-map-selector">
        <label htmlFor={selector}>Polazna država</label>
        <select id={selector} value={selected.id} onChange={(event) => onSelect(Number(event.target.value))}>
          {states.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
        </select>
      </div>
      <div className="ks-world-report-heading">
        <h2 aria-live="polite">{selected.name}</h2>
        {hasTerritory === false ? <p>Nema zasebnu teritoriju na karti.</p> : null}
      </div>
      {rows.length ? (
        <ul className="ks-world-relation-rows" aria-label="Odnosi sa ostalim državama" tabIndex={0}>
          {rows.map((row) => (
            <li key={row.id} className={`tone-${row.tone}`}>
              <span><strong>{row.name}</strong><small>{row.label}</small></span>
              <b>{row.score}</b>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nema drugih država za poređenje" />}
      <div className="ks-world-report-actions">
        <GameButton size="small" to={stateHref(selected.id)}>Otvori dosije države</GameButton>
      </div>
    </aside>
  );
}

function WorldRelationsMap({ simulationId, turnNumber, seat, states, relations, selectedId, onSelect, stateHref }) {
  const { record, isLoading, error, reload } = useMapPreview(simulationId, { enabled: true, turnNumber, seat });
  const map = useMemo(() => buildWorldRelationsMap(record?.map), [record]);
  const selected = resolveWorldRelationState(states, selectedId, map);
  const rows = useMemo(() => selected ? listWorldRelations(states, relations, selected.id) : [], [states, relations, selected]);
  if (!selected) return <EmptyState title="Nema javnih odnosa za prikaz" message="Nema drugih država za poređenje." />;
  return (
    <div className="ks-world-relations-map">
      <section className="ks-plate ks-world-map-board" aria-label="Karta javnih odnosa">
        <div className="ks-world-map-head">
          <h2>Karta odnosa</h2>
          <span>Izaberi državu na karti</span>
        </div>
        <ViewState isLoading={isLoading} error={error} hasData={Boolean(record)} isEmpty={!map} onRetry={reload}
          errorTitle="Karta nije učitana" loadingMessage="Učitavanje karte…"
          empty={{ title: 'Partija nema mapu', message: 'Izaberi državu sa spiska da vidiš njene odnose.' }}>
          {() => <WorldPoliticalMap map={map} states={states} selected={selected} rows={rows} onSelect={onSelect} />}
        </ViewState>
        <ul className="ks-world-relation-legend" aria-label="Oznake odnosa">
          <li className="tone-selected"><i aria-hidden="true" /> Izabrana država</li>
          {Object.entries(RELATION_SIGN_LABELS).map(([tone, label]) => (
            <li key={tone} className={`tone-${tone}`}><i aria-hidden="true" /> {label}</li>
          ))}
        </ul>
      </section>
      <WorldRelationsReport states={states} selected={selected} rows={rows} hasTerritory={map ? Boolean(map.paths[selected.id]) : undefined}
        onSelect={onSelect} stateHref={stateHref} />
    </div>
  );
}

export default WorldRelationsMap;
