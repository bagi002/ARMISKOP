import useRowFlash from '../../hooks/useRowFlash';
import { columnClassName, joinClasses } from '../../utils/uiKit';

// Jedan red DataTable-a: celije iz kolona, opciona klasa celije, rowHeader (th) i colSpan po redu (REQ-SW-571).
// Red sa promijenjenim brojem kratko zasvijetli (REQ-SW-1414); memoryKey ga prepoznaje i poslije poteza.

function renderCells(row, columns) {
  const cells = [];
  let skip = 0;
  columns.forEach((column) => {
    if (skip > 0) {
      skip -= 1;
      return;
    }
    const span = column.colSpan?.(row) ?? 1;
    skip = Math.max(0, span - 1);
    const isHeader = typeof column.rowHeader === 'function' ? column.rowHeader(row) : Boolean(column.rowHeader);
    const Tag = isHeader ? 'th' : 'td';
    cells.push(
      <Tag
        key={column.key}
        scope={isHeader ? 'row' : undefined}
        colSpan={span > 1 ? span : undefined}
        className={joinClasses(columnClassName(column), column.longText && 'is-long', column.cellClassName?.(row))}
      >
        {column.render ? column.render(row) : row[column.key]}
      </Tag>
    );
  });
  return cells;
}

// Tasteri na ugnjezdenim kontrolama (link, dugme, polje) ne biraju red.
const createRowKeyHandler = (row, onSelect) => (event) => {
  if (event.target !== event.currentTarget) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onSelect(row);
  }
};

function DataTableRow({ row, columns, isSelected = false, onSelect, className, rowProps, memoryKey }) {
  const ref = useRowFlash(memoryKey);
  const classes = joinClasses(className, onSelect && 'is-selectable', isSelected && 'is-selected');
  return (
    <tr
      ref={ref}
      {...(rowProps ?? {})}
      className={classes}
      aria-current={isSelected ? 'true' : undefined}
      tabIndex={onSelect ? rowProps?.tabIndex ?? 0 : undefined}
      onClick={onSelect ? () => onSelect(row) : undefined}
      onKeyDown={onSelect ? createRowKeyHandler(row, onSelect) : undefined}
    >
      {renderCells(row, columns)}
    </tr>
  );
}

export { createRowKeyHandler };
export default DataTableRow;
