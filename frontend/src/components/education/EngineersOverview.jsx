import HeroKpiStrip from '../HeroKpiStrip';
import { formatShare } from '../../utils/educationUi';

// Zbir inzenjera sveta: broj, zaposlenost, prosecan nivo i tokovi poslednje godine (REQ-SW-258).
function EngineersOverview({ summary, flows }) {
  const employedShare = summary.total > 0 ? summary.employed / summary.total : 0;
  const kpis = [
    { key: 'total', label: 'Inzenjeri', value: summary.total, hint: `${summary.emigrants} radi van domovine` },
    {
      key: 'employed',
      label: 'Zaposleni',
      value: summary.employed,
      hint: summary.total > 0 ? `${formatShare(employedShare, 0)} · ${summary.unemployed} trazi posao` : 'jos nema inzenjera',
      hintTone: summary.unemployed > 0 ? 'warn' : ''
    },
    { key: 'level', label: 'Prosecan nivo', value: summary.averageLevel.toLocaleString('sr-RS', { maximumFractionDigits: 1 }) },
    {
      key: 'flows',
      label: 'Poslednja godina',
      value: `+${flows.graduates}`,
      hint: `diplomaca · ${flows.retirements} u penziju · ${flows.migrations} se odselilo`,
      title: 'Zbir poslednja 4 poteza'
    }
  ];

  return (
    <section className="panel-card education-kpis">
      <HeroKpiStrip kpis={kpis} />
    </section>
  );
}

export default EngineersOverview;
