function EconomySortHeader({ columns, sortConfig, onSortChange }) {
  return (
    <thead>
      <tr>
        {columns.map((column) => (
          <th key={column.key} className={column.numeric ? 'numeric' : ''}>
            <button type="button" className="states-table-sort" onClick={() => onSortChange(column.key)}>
              {column.label}
              <span className="sort-arrow">
                {sortConfig.key === column.key ? (sortConfig.direction === 'asc' ? '▲' : '▼') : '-'}
              </span>
            </button>
          </th>
        ))}
      </tr>
    </thead>
  );
}

export default EconomySortHeader;
