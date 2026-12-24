import { Fragment, useMemo, useState } from 'react';
import { columnClassName, joinClasses, nextSortState, sortRows } from '../../utils/uiKit';
import DataTableRow from './DataTableRow';
import EmptyState from './EmptyState';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' };

// Oznaka smjera oblikom; CSS prema aria-sort sakriva suprotni trougao.
function SortMark() {
  return (
    <svg className="ui-sort-mark" viewBox="0 0 8 12" aria-hidden="true">
      <path className="is-asc" d="M4 0 8 5H0z" />
      <path className="is-desc" d="M4 12 0 7h8z" />
    </svg>
  );
}

function HeaderCell({ column, sort, onSort }) {
  const direction = sort?.key === column.key ? sort.direction : null;
  return (
    <th scope="col" className={columnClassName(column)} title={column.title} aria-sort={direction ? ARIA_SORT[direction] : undefined}>
      {column.sortable ? (
        <button type="button" className="ui-table-sort" onClick={() => onSort(column.key)}>
          {column.label}
          <SortMark />
        </button>
      ) : column.label}
    </th>
  );
}

// Naslov dijela tabele preko svih kolona, sa zbirom desno. Uz `onToggle` naslov je dugme koje otvara dio (`isOpen`).
function GroupRow({ group, span }) {
  return (
    <tr className="ui-table-group">
      <th scope="colgroup" colSpan={span}><span>{group.onToggle ? <button type="button" className="ui-table-group-toggle" aria-expanded={Boolean(group.isOpen)} onClick={group.onToggle}>{group.title}</button> : group.title}{group.extra ? <small>{group.extra}</small> : null}{group.note ? <b>{group.note}</b> : null}</span></th>
    </tr>
  );
}

// Tabela podataka: mono zaglavlja, sortiranje klikom, izabran red (klik ili Enter) i prazno stanje (REQ-SW-571).
// Dodatno (REQ-SW-620): caption, footer (tfoot), className/wrapClassName, rowClassName/rowProps po redu, kolone sa
// className/cellClassName/rowHeader/colSpan i kontrolisano sortiranje (sort + onSortChange; redove tada sortira roditelj).
// REQ-SW-952: kolona `numeric` (desno, tabularne cifre, bez preloma) i `longText` (dugo ime se prelama, bez skracivanja);
// `stickyHeader` daje tabeli svoj skrol sa vidljivim zaglavljem; `emptyAction` je izlaz iz praznog rezultata filtera.
// REQ-SW-1427: `groups` dijeli tabelu na dijelove sa naslovom; red pripada dijelu preko `row.group`.
function DataTable({
  columns, rows, rowKey = 'id', initialSort = null, selectedKey, onSelect, emptyTitle = 'Nema podataka', emptyMessage, emptyAction, label,
  caption, footer, className, wrapClassName, rowClassName, rowProps, stickyHeader = false, groups, sort: controlledSort, onSortChange
}) {
  const [localSort, setLocalSort] = useState(initialSort);
  const isControlled = typeof onSortChange === 'function';
  const sort = isControlled ? controlledSort : localSort;
  const sortedRows = useMemo(() => (isControlled ? (Array.isArray(rows) ? rows : []) : sortRows(rows, columns, localSort)), [rows, columns, localSort, isControlled]);
  const keyOf = (row) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey]);
  const handleSort = (key) => (isControlled ? onSortChange(key) : setLocalSort((current) => nextSortState(current, key)));

  if (sortedRows.length === 0) return <EmptyState title={emptyTitle} message={emptyMessage} action={emptyAction} announce={Boolean(emptyAction)} />;

  const name = label ?? (typeof caption === 'string' ? caption : null);
  const scrollProps = stickyHeader ? { role: 'region', 'aria-label': name ?? 'Tabela', tabIndex: 0 } : undefined;

  const renderRow = (row) => {
    const key = keyOf(row);
    return (
      <DataTableRow
        key={key}
        memoryKey={name ? `red:${name}:${key}` : undefined}
        row={row}
        columns={columns}
        isSelected={selectedKey !== undefined && key === selectedKey}
        onSelect={onSelect}
        className={rowClassName?.(row)}
        rowProps={rowProps?.(row)}
      />
    );
  };

  return (
    <div className={joinClasses('ui-table-wrap', stickyHeader && 'is-sticky', wrapClassName)} {...scrollProps}>
      <table className={joinClasses('ui-table', className)} aria-label={label}>
        {caption ? <caption>{caption}</caption> : null}
        <thead>
          <tr>{columns.map((column) => <HeaderCell key={column.key} column={column} sort={sort} onSort={handleSort} />)}</tr>
        </thead>
        <tbody>
          {groups ? groups.map((group) => (
            <Fragment key={group.key}>
              <GroupRow group={group} span={columns.length} />
              {sortedRows.filter((row) => row.group === group.key).map(renderRow)}
            </Fragment>
          )) : sortedRows.map(renderRow)}
        </tbody>
        {footer ? <tfoot>{footer}</tfoot> : null}
      </table>
    </div>
  );
}

export default DataTable;
