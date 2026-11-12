// Tabela u kojoj se red bira klikom ili tastaturom (Enter/razmak); izabrani red je istaknut.
function SelectableTable({ columns, rows, selectedId, onSelect, ariaLabel, rowClassName }) {
  return (
    <div className="selectable-table-wrap">
      <table className="selectable-table" aria-label={ariaLabel}>
        <thead>
          <tr>{columns.map((column) => <th key={column.key} className={column.className}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isSelected = String(row.id) === String(selectedId);
            return (
              <tr
                key={row.id}
                tabIndex={0}
                aria-selected={isSelected}
                className={`${isSelected ? 'selected' : ''} ${rowClassName?.(row) ?? ''}`}
                onClick={() => onSelect(String(row.id))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(String(row.id));
                  }
                }}
              >
                {columns.map((column) => <td key={column.key} className={column.className}>{column.render(row)}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default SelectableTable;
