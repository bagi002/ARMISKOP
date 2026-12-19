import { useState } from 'react';
import { MONEY_LINES, TREND_LABELS, TREND_TURNS, summarizeBusiness } from '../../utils/companyBusinessUi';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { formatPercent } from '../../utils/industryStatisticsUi';
import { formatTurnLabel, seriesValues } from '../../utils/statisticsUi';
import StatisticsLineChart from '../StatisticsLineChart';
import StatisticsSeriesPicker from '../StatisticsSeriesPicker';
import { GamePanel } from '../ui';
import CompanyBusinessTable from './CompanyBusinessTable';

const signedMoney = (value) => `${value > 0 ? '+' : ''}${formatRoundedCurrency(value)}`;

// Kako firma posluje: sazetak, novac/prihod/rashodi kroz vreme i tabela po potezima (REQ-SW-184).
function CompanyBusinessPanel({ company, turns, title = 'Poslovanje kompanije', toolbarExtra }) {
  const [selectedIds, setSelectedIds] = useState(['cash', 'revenue', 'expenses']);
  const summary = summarizeBusiness(company.series);
  const turnLabel = (point) => formatTurnLabel(turns.find((turn) => turn.turnNumber === point.turnNumber) ?? { month: 0, year: point.turnNumber });

  return (
    <GamePanel eyebrow="Poslovanje" title={title} chamfered={false} className="stats-card">
      {toolbarExtra ? <div className="co-toolbar">{toolbarExtra}</div> : null}
      {summary ? (
        <dl className="procurement-variant-facts">
          <div><dt>Novac sada</dt><dd>{formatRoundedCurrency(summary.cashNow)}</dd></div>
          <div><dt>Promjena novca</dt><dd className={summary.cashChange < 0 ? 'procurement-negative' : ''}>{signedMoney(summary.cashChange)}</dd></div>
          <div><dt>Prihod ukupno</dt><dd>{formatRoundedCurrency(summary.revenueTotal)}</dd></div>
          <div><dt>Rashodi ukupno</dt><dd>{formatRoundedCurrency(summary.expensesTotal)}</dd></div>
          <div><dt>Neto tok ukupno</dt><dd className={summary.netTotal < 0 ? 'procurement-negative' : ''}>{signedMoney(summary.netTotal)}</dd></div>
          <div><dt>Neto / prihod</dt><dd>{summary.margin === null ? '-' : formatPercent(summary.margin)}</dd></div>
          <div><dt>Prihod {TREND_TURNS} pot. (trend)</dt><dd>{formatRoundedCurrency(summary.revenueRecent)} · {TREND_LABELS[summary.revenueTrend]}</dd></div>
          <div><dt>Potezi u plusu</dt><dd>{summary.profitableTurns} / {summary.turnsCount}</dd></div>
          <div><dt>Najbolji potez</dt><dd>{turnLabel(summary.bestTurn)}: {signedMoney(summary.bestTurn.netFlow)}</dd></div>
          <div><dt>Najslabiji potez</dt><dd>{turnLabel(summary.worstTurn)}: {signedMoney(summary.worstTurn.netFlow)}</dd></div>
          <div><dt>Kredit sada</dt><dd className={summary.creditNow > 0 ? 'procurement-negative' : ''}>{formatRoundedCurrency(summary.creditNow)}</dd></div>
        </dl>
      ) : null}
      <p className="so-note">Novac i kredit su stanje na kraju poteza iz knjige firme; prihod, rashodi i neto tok su tokovi poteza (neto tok ne računa kredit ni GM intervencije).</p>
      <StatisticsSeriesPicker items={MONEY_LINES} selectedIds={selectedIds} onChange={setSelectedIds} />
      <StatisticsLineChart
        turns={turns}
        lines={MONEY_LINES.filter((line) => selectedIds.includes(line.id))
          .map((line) => ({ key: line.id, label: line.label, color: line.color, values: seriesValues(company.series, (point) => point[line.id]) }))}
        formatValue={formatRoundedCurrency}
        emptyText="Izaberi bar jednu stavku."
      />
      <CompanyBusinessTable series={company.series} turns={turns} />
    </GamePanel>
  );
}

export default CompanyBusinessPanel;
