import { GamePanel } from '../../ui';

// Prihodi i rashodi po godinama (REQ-SW-623): parovi vodoravnih traka sa iznosom, bilans desno, legenda;
// klik na godinu bira tu godinu u knjizi ispod. Godina u toku je procjena (prugasta traka).
function StateYearChart({ rows, selectedIndex, onSelectYear }) {
  return (
    <GamePanel className="se-years" eyebrow="Po godinama" title="Prihodi i rashodi" chamfered={false}>
      <ul className="se-years-legend" aria-label="Legenda">
        <li className="is-in"><i aria-hidden="true" />Prihodi</li>
        <li className="is-out"><i aria-hidden="true" />Rashodi</li>
        <li className="is-estimate"><i aria-hidden="true" />godina u toku (procjena)</li>
      </ul>
      <div className="se-years-rows">
        {rows.map((row) => (
          <button key={row.index} type="button" className={`se-year${row.index === selectedIndex ? ' is-selected' : ''}${row.isEstimate ? ' is-estimate' : ''}`}
            onClick={() => onSelectYear(row.index)} aria-pressed={row.index === selectedIndex} title={row.hint}>
            <span className="se-year-label">{row.label}</span>
            <span className="se-year-bars">
              <span className="se-year-bar is-in"><span style={{ width: `${row.income.width}%` }} /><b>{row.income.text}</b></span>
              <span className="se-year-bar is-out"><span style={{ width: `${row.expense.width}%` }} /><b>{row.expense.text}</b></span>
            </span>
            <strong className={`se-year-balance${row.balance === null ? '' : row.balance < 0 ? ' is-negative' : ' is-positive'}`}>{row.balanceText}</strong>
          </button>
        ))}
      </div>
    </GamePanel>
  );
}

export default StateYearChart;
