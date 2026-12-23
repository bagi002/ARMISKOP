import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { fetchArmyShortages } from '../../../api/simulationStateFinanceApi';
import useRetryableRecord from '../../../hooks/useRetryableRecord';
import { buildDefenseShortage, defenseOrderLink, resolveMainOrder } from '../../../utils/defenseOverviewUi';
import { ErrorState, GameButton, LoadingState } from '../../ui';

const formatCount = (count) => Math.round(count).toLocaleString('sr-RS');

function ShortageValue({ row }) {
  return row.toBuy > 0
    ? <strong className="ks-tone-bad">stvarno fali {formatCount(row.toBuy)}</strong>
    : <strong className="ks-tone-good">pokriveno</strong>;
}

function ShortageRow({ row, isOpen, onToggle, renderOrder }) {
  const listId = `defense-shortage-${row.key}`;
  return (
    <li>
      <button type="button" className="ks-defense-row" aria-expanded={isOpen} aria-controls={listId} onClick={onToggle}>
        <span>{row.label}<small>treba jedinicama {formatCount(row.missing)}{row.cover ? ` · ${row.cover}` : ''}</small></span>
        <ShortageValue row={row} />
      </button>
      <ul id={listId} className="ks-defense-by-army" hidden={!isOpen}>
        {isOpen ? row.armies.map((army) => (
          <li key={army.armyId}>
            <span>{army.name}<small>treba {formatCount(army.missing)}{army.cover ? ` · ${army.cover}` : ''}</small></span>
            <ShortageValue row={army} />
            {army.toBuy > 0 ? renderOrder(army, row.key) : null}
          </li>
        )) : null}
      </ul>
    </li>
  );
}

// Manjak opreme svih vojski (REQ-SW-1411): zbir po kategoriji, red se otvara po vojsci, najveći manjak je glavna radnja.
function DefenseShortage({ simulationId, stateId, canEdit }) {
  const { pathname, search } = useLocation();
  const [openKey, setOpenKey] = useState(null);
  const { record, error, isLoading, reload } = useRetryableRecord(() => fetchArmyShortages(simulationId, stateId), `${simulationId}:${stateId}`);
  const armies = record?.armies ?? [];
  const rows = buildDefenseShortage(record);
  const main = canEdit ? resolveMainOrder(rows) : null;
  const linkOf = (army, category) => defenseOrderLink(simulationId, army, category, pathname + search);
  return (
    <section className="ks-plate ks-defense-shortage" aria-label="Manjak opreme">
      <h4>{armies.length === 1 ? `Manjak · ${armies[0].name}` : 'Manjak opreme'}</h4>
      <div className="ks-scroll">
        {error ? <ErrorState compact title="Manjak nije učitan" message={error.message} onRetry={reload} isRetrying={isLoading} />
          : !record ? <LoadingState message="Učitavanje manjka…" />
            : rows.length ? (
              <ul className="ks-defense-rows">
                {rows.map((row) => (
                  <ShortageRow key={row.key} row={row} isOpen={openKey === row.key} onToggle={() => setOpenKey(openKey === row.key ? null : row.key)}
                    renderOrder={(army, category) => (canEdit ? <GameButton size="small" to={linkOf(army, category)}>Naruči</GameButton> : null)} />
                ))}
              </ul>
            ) : <p>{armies.length ? 'Jedinicama ne fali oprema.' : 'Država nema vojsku.'}</p>}
      </div>
      {main ? (
        <footer><GameButton variant="primary" to={linkOf(main, main.category)}>Naruči {main.text}{armies.length > 1 ? ` · ${main.name}` : ''}</GameButton></footer>
      ) : null}
    </section>
  );
}

export default DefenseShortage;
