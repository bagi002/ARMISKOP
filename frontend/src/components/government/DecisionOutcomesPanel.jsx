// Uporedni prikaz stanja i prednosti/mana prihvatanja i odbijanja u depeši (REQ-SW-1343, #849).
function OutcomeColumn({ tone, data }) {
  return (
    <section className={`ks-decision-outcome is-${tone}`}>
      <h4>{data.title}</h4>
      <ul>
        {data.pros.map((text) => (
          <li key={`p-${text}`} className="is-pro">
            <span className="ks-outcome-mark" aria-hidden="true">+</span>
            <span>{text}</span>
          </li>
        ))}
        {data.cons.map((text) => (
          <li key={`c-${text}`} className="is-con">
            <span className="ks-outcome-mark" aria-hidden="true">−</span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function DecisionOutcomesPanel({ outcomes }) {
  if (!outcomes) return null;
  const { comparison = [], accept, reject, counterNote } = outcomes;
  return (
    <div className="ks-decision-outcomes" aria-label="Poređenje ishoda odluke">
      {comparison.length > 0 ? (
        <dl className="ks-decision-diff">
          {comparison.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>
                {row.from ? <span className="ks-diff-from">{row.from}</span> : null}
                {row.from ? <span className="ks-diff-arrow" aria-hidden="true"> → </span> : null}
                <strong>{row.to}</strong>
                {row.note ? <small>{row.note}</small> : null}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="ks-decision-columns">
        <OutcomeColumn tone="accept" data={accept} />
        <OutcomeColumn tone="reject" data={reject} />
      </div>
      {counterNote ? <p className="ks-decision-counter-note">{counterNote}</p> : null}
    </div>
  );
}

export default DecisionOutcomesPanel;
