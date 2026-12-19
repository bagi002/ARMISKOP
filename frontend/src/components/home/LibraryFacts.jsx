// Činjenice izabrane stavke (REQ-SW-960): brojevi tabularnim ciframa, tekst (uloga, veličina) preko cijelog reda.
function LibraryFacts({ facts }) {
  return (
    <dl className="mm-library-facts">
      {facts.map((fact) => (
        <div key={fact.label} className={fact.span ? `is-span-${fact.span}` : undefined}>
          <dt>{fact.label}</dt>
          <dd className={fact.numeric ? 'is-numeric' : undefined}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default LibraryFacts;
