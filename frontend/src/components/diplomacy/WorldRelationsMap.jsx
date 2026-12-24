import { useId, useMemo } from 'react';
import useMapPreview from '../../hooks/useMapPreview';
import {
  WORLD_RELATION_LEGEND, WORLD_RELATION_TICKS,
  buildWorldRelationsMap, listWorldRelations, resolveWorldRelationState, worldRelationsMapLabels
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
            style={relation ? { '--ks-rel-strength': `${relation.strength}%` } : undefined}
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

function WorldRelationsReport({ states, selected, rows, hasTerritory, onSelect, stateHref, showMap }) {
  const selector = useId();
  return (
    <aside className={showMap ? 'ks-plate ks-world-map-report' : 'ui-panel world-relations-list'} aria-label="Odnosi izabrane države">
      <div className="ks-world-map-selector">
        <label htmlFor={selector}>Polazna država</label>
        <select id={selector} value={selected.id} onChange={(event) => onSelect(Number(event.target.value))}>
          {states.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
        </select>
      </div>
      <div className="ks-world-report-heading">
        <h2 aria-live="polite">{selected.name}</h2>
        {Number.isFinite(selected.reputation) ? <p>Reputacija {Math.round(selected.reputation)}</p> : null}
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

function WorldRelationsMap({ simulationId, turnNumber, seat, states, relations, selectedId, preferredId, onSelect, stateHref, showMap }) {
  const { record, isLoading, error, reload } = useMapPreview(simulationId, { enabled: showMap, turnNumber, seat });
  const map = useMemo(() => showMap ? buildWorldRelationsMap(record?.map) : null, [record, showMap]);
  const selected = resolveWorldRelationState(states, selectedId, map, preferredId);
  const rows = useMemo(() => selected ? listWorldRelations(states, relations, selected.id) : [], [states, relations, selected]);
  if (!selected) return <EmptyState title="Nema javnih odnosa za prikaz" message="Nema drugih država za poređenje." />;
  return (
    <div className="ks-world-relations-map">
      {showMap ? <section className="ks-plate is-fill ks-world-map-board" aria-label="Karta javnih odnosa">
        <div className="ks-world-map-head">
          <h2>Karta odnosa</h2>
          <span>Izaberi državu na karti</span>
        </div>
        <ViewState isLoading={isLoading} error={error} hasData={Boolean(record)} isEmpty={!map} onRetry={reload}
          errorTitle="Karta nije učitana" loadingMessage="Učitavanje karte…"
          empty={{ title: 'Partija nema mapu', message: 'Izaberi državu sa spiska da vidiš njene odnose.' }}>
          {() => <WorldPoliticalMap map={map} states={states} selected={selected} rows={rows} onSelect={onSelect} />}
        </ViewState>
        <div className="ks-world-relation-legend" role="group" aria-label="Skala odnosa">
          <span className="ks-world-legend-selected"><i aria-hidden="true" /> Izabrana država</span>
          <div className="ks-world-relation-scale">
            <div className="ks-world-relation-bar" aria-hidden="true">
              {WORLD_RELATION_LEGEND.slice(1).map((item) => (
                <i key={item.key} style={{ left: `${item.percent}%` }} />
              ))}
            </div>
            <div className="ks-world-relation-bands"
              style={{ gridTemplateColumns: WORLD_RELATION_LEGEND.map((item) => `${item.weight}fr`).join(' ') }}>
              {WORLD_RELATION_LEGEND.map((item) => (
                <span key={item.key} className="ks-world-relation-band" title={`${item.label} (${item.rangeLabel})`}>
                  {item.label}
                </span>
              ))}
            </div>
            <div className="ks-world-relation-ticks" aria-hidden="true">
              {WORLD_RELATION_TICKS.map((tick) => (
                <span key={tick.value} className={tick.edge ? `is-${tick.edge}` : undefined}
                  style={tick.edge ? undefined : { left: `${tick.percent}%` }}>{tick.label}</span>
              ))}
            </div>
          </div>
        </div>
      </section> : null}
      <WorldRelationsReport states={states} selected={selected} rows={rows} hasTerritory={map ? Boolean(map.paths[selected.id]) : undefined}
        onSelect={onSelect} stateHref={stateHref} showMap={showMap} />
    </div>
  );
}

export default WorldRelationsMap;
