import { formatPercent } from '../utils/cityEconomyUi';
import { seriesValues, summarizeValues } from '../utils/statisticsUi';
import {
  NATIONALITY_MODES,
  WORLD_KEY,
  buildLatestSlices,
  buildNationalityLines,
  resolveNationalityGroups,
  resolveNationalitySeries
} from '../utils/statisticsNationalityUi';
import NationalityDonut from './NationalityDonut';
import { EmptyState } from './ui';
import StatisticsLineChart from './StatisticsLineChart';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const readValue = (point) => point.value;

// Stanovnistvo po nacionalnosti na glavnom grafikonu drzava (REQ-SW-213).
function StatisticsNationalityView({ turns, states, nationalities, scope, modeKey }) {
  const mode = NATIONALITY_MODES.find((item) => item.key === modeKey);
  const isWorld = scope === WORLD_KEY;
  const series = resolveNationalitySeries(states, scope);
  if (series.length === 0) {
    return <EmptyState title="Nema snimaka" message="Jos nema snimaka sa nacionalnoscu. Podaci se pojavljuju posle sledeceg poteza." />;
  }

  const groups = resolveNationalityGroups(series, nationalities ?? []);
  const lines = buildNationalityLines(series, groups, modeKey);
  const latest = buildLatestSlices(series, groups, isWorld ? null : states.find((state) => String(state.id) === String(scope))?.nationalityId ?? null);

  return (
    <>
      <StatisticsLineChart
        turns={turns}
        lines={lines.map((line) => ({ key: line.key, label: line.label, color: line.color, values: seriesValues(line.points, readValue) }))}
        formatValue={mode.format}
      />
      <div className="stats-insights has-aside">
        <figure className="stats-insights-aside">
          <NationalityDonut
            slices={latest.slices}
            centerValue={isWorld ? String(Object.keys(series.at(-1).nationalities).length) : formatPercent(latest.homePercent, 0)}
            centerLabel={isWorld ? 'nacija' : 'domaci'}
          />
          <figcaption className="so-note">Sastav u poslednjem snimku</figcaption>
        </figure>
        <StatisticsSummaryTable
          nameLabel="Nacionalnost"
          format={mode.format}
          rows={lines.map((line) => ({ id: line.key, label: line.label, color: line.color, summary: summarizeValues(line.points, readValue) }))}
        />
      </div>
    </>
  );
}

export default StatisticsNationalityView;
