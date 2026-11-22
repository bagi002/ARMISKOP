import { useMemo, useState } from 'react';
import { nextSortState, sortRows } from '../../utils/uiKit';
import DataTableRow from './DataTableRow';
import EmptyState from './EmptyState';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' };

function joinClasses(...parts) {
  return parts.filter(Boolean).join(' ') || undefined;
}

function HeaderCell({ column, sort, onSort }) {
  const direction = sort?.key === column.key ? sort.direction : null;
  const className = joinClasses(column.align === 'right' && 'align-right', column.className);
  return (
    <th scope="col" className={className} title={column.title} aria-sort={direction ? ARIA_SORT[direction] : undefined}>
      {column.sortable ? (
        <button type="button" className="ui-table-sort" onClick={() => onSort(column.key)}>
          {column.label}
          <span aria-hidden="true">{direction === 'asc' ? '▲' : direction === 'desc' ? '▼' : '◇'}</span>
        </button>
      ) : column.label}
    </th>
  );
}

// Tabela podataka: mono zaglavlja, sortiranje klikom, izabran red (klik ili Enter) i prazno stanje (REQ-SW-571).
// Dodatno (REQ-SW-620): caption, footer (tfoot), className/wrapClassName, rowClassName/rowProps po redu, kolone sa
// className/cellClassName/rowHeader/colSpan i kontrolisano sortiranje (sort + onSortChange; redove tada sortira roditelj).
function DataTable({
  columns, rows, rowKey = 'id', initialSort = null, selectedKey, onSelect, emptyTitle = 'Nema podataka', emptyMessage, label,
  caption, footer, className, wrapClassName, rowClassName, rowProps, sort: controlledSort, onSortChange
}) {
  const [localSort, setLocalSort] = useState(initialSort);
  const isControlled = typeof onSortChange === 'function';
  const sort = isControlled ? controlledSort : localSort;
  const sortedRows = useMemo(() => (isControlled ? (Array.isArray(rows) ? rows : []) : sortRows(rows, columns, localSort)), [rows, columns, localSort, isControlled]);
  const keyOf = (row) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey]);
  const handleSort = (key) => (isControlled ? onSortChange(key) : setLocalSort((current) => nextSortState(current, key)));

  if (sortedRows.length === 0) return <EmptyState title={emptyTitle} message={emptyMessage} />;

  return (
    <div className={joinClasses('ui-table-wrap', wrapClassName)}>
      <table className={joinClasses('ui-table', className)} aria-label={label}>
        {caption ? <caption>{caption}</caption> : null}
        <thead>
          <tr>{columns.map((column) => <HeaderCell key={column.key} column={column} sort={sort} onSort={handleSort} />)}</tr>
        </thead>
        <tbody>
          {sortedRows.map((row) => {
            const key = keyOf(row);
            return (
              <DataTableRow
                key={key}
                row={row}
                columns={columns}
                isSelected={selectedKey !== undefined && key === selectedKey}
                onSelect={onSelect}
                className={rowClassName?.(row)}
                rowProps={rowProps?.(row)}
              />
            );
          })}
        </tbody>
        {footer ? <tfoot>{footer}</tfoot> : null}
      </table>
    </div>
  );
}

export default DataTable;
