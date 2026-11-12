// Traka kljucnih pokazatelja u zaglavlju drzave i grada; kpis: [{ key, label, value, tone?, hint?, hintTone? }].
function HeroKpiStrip({ kpis }) {
  return (
    <dl className="entity-kpi-strip">
      {kpis.map((kpi) => (
        <div key={kpi.key} className={`entity-kpi ${kpi.key}`} title={kpi.title}>
          <dt>{kpi.label}</dt>
          <dd className={kpi.tone ?? ''}>{kpi.value}</dd>
          {kpi.hint ? <span className={`entity-kpi-hint ${kpi.hintTone ?? ''}`}>{kpi.hint}</span> : null}
        </div>
      ))}
    </dl>
  );
}

export default HeroKpiStrip;
