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
import StatisticsChartView from './StatisticsChartView';
import StatisticsSummaryTable from './StatisticsSummaryTable';

const readValue = (point) => point.value;

// Stanovništvo po nacionalnosti na glavnom grafikonu država (REQ-SW-213, REQ-SW-1080).
function StatisticsNationalityView({ turns, states, nationalities, scope, modeKey, desk = false, viewState }) {
  const mode = NATIONALITY_MODES.find((item) => item.key === modeKey);
  const isWorld = scope === WORLD_KEY;
  const series = resolveNationalitySeries(states, scope);
  if (series.length === 0) {
    return <EmptyState title="Nema snimaka" message="Još nema snimaka sa nacionalnošću. Podaci se pojavljuju poslije sljedećeg poteza." />;
  }

  const groups = resolveNationalityGroups(series, nationalities ?? []);
  const lines = buildNationalityLines(series, groups, modeKey);
  const latest = buildLatestSlices(series, groups, isWorld ? null : states.find((state) => String(state.id) === String(scope))?.nationalityId ?? null);

  return (
    <>
      <StatisticsChartView
        desk={desk}
        viewState={viewState}
        turns={turns}
        lines={lines.map((line) => ({ key: line.key, label: line.label, color: line.color, values: seriesValues(line.points, readValue) }))}
        formatValue={mode.format}
        unit={mode.unit}
        label={desk ? `Stanovništvo po nacionalnosti · ${isWorld ? 'Cijeli svijet' : states.find((state) => String(state.id) === scope)?.name ?? ''}` : 'Stanovništvo po nacionalnosti'}
      />
      <div className="stats-insights has-aside">
        <figure className="stats-insights-aside">
          <NationalityDonut
            slices={latest.slices}
            centerValue={isWorld ? String(Object.keys(series.at(-1).nationalities).length) : formatPercent(latest.homePercent, 0)}
            centerLabel={isWorld ? 'nacija' : 'domaći'}
          />
          <figcaption className="so-note">Sastav u posljednjem snimku</figcaption>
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
