import { useId } from 'react';

function DocumentTable({ title, head, rows }) {
  return (
    <table>
      <caption>{title}</caption>
      <thead><tr>{head.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map(([label, ...values], index) => (
        <tr key={`${label}-${index}`}><th scope="row">{label}</th>{values.map((value, column) => <td key={head[column + 1]}>{value}</td>)}</tr>
      ))}</tbody>
    </table>
  );
}

// Službeni dokument na papiru (REQ-SW-1428): isti u obje palete, sa svojim skrolom, a radnje ostaju na ploči ispod njega.
function DutyDocument({ document, actions }) {
  const titleId = useId();
  const { state, ministry, number, date, subject, text, facts, tables, total, signature } = document;
  return (
    <aside className="ks-plate ks-dossier ks-duty-document" aria-labelledby={titleId}>
      <div className="ks-duty-sheet" tabIndex={0} role="region" aria-labelledby={titleId}>
        <article className="paper">
          <header>
            <p><b>{state}</b><span>{ministry}</span></p>
            <p><span>Broj: {number}</span><span>{date}</span></p>
          </header>
          <h2 id={titleId}><small>Predmet</small> {subject}</h2>
          {text.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {facts.length ? <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : null}
          {tables.map((table) => <DocumentTable key={table.title} {...table} />)}
          {total ? <p className="ks-duty-total"><span>{total.label}</span><b>{total.value}</b></p> : null}
          <footer className={signature.isActing ? 'is-acting' : undefined}><b>{signature.name}</b><span>{signature.role}</span></footer>
        </article>
      </div>
      {actions ? <div className="ks-dossier-foot ks-actions">{actions}</div> : null}
    </aside>
  );
}

export default DutyDocument;
