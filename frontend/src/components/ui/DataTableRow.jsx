// Jedan red DataTable-a: celije iz kolona, opciona klasa celije, rowHeader (th) i colSpan po redu (REQ-SW-571).
function joinClasses(...parts) {
  return parts.filter(Boolean).join(' ') || undefined;
}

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
        className={joinClasses(column.align === 'right' && 'align-right', column.className, column.cellClassName?.(row))}
      >
        {column.render ? column.render(row) : row[column.key]}
      </Tag>
    );
  });
  return cells;
}

function DataTableRow({ row, columns, isSelected = false, onSelect, className, rowProps }) {
  const classes = joinClasses(className, onSelect && 'is-selectable', isSelected && 'is-selected');
  const handleKeyDown = (event) => {
    // Tasteri na ugnjezdenim kontrolama (link, dugme, polje) ne biraju red.
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(row);
    }
  };
  return (
    <tr
      {...(rowProps ?? {})}
      className={classes}
      aria-selected={onSelect ? isSelected : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onClick={onSelect ? () => onSelect(row) : undefined}
      onKeyDown={onSelect ? handleKeyDown : undefined}
    >
      {renderCells(row, columns)}
    </tr>
  );
}

export default DataTableRow;
