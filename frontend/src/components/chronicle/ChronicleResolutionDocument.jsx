import { editionMonthLabel } from '../../utils/chronicleUi';

// Ceo tekst usvojene UN rezolucije u vesti: zaglavlje, preambula, clanovi po odeljcima i ishod glasanja (REQ-SW-315).
function DocumentSections({ sections }) {
  if (!sections.length) {
    return <p className="paper-resolution-empty">Rezolucija nema obavezujucih odredbi; usvojena je kao izjava članica.</p>;
  }
  let article = 0;
  return sections.map((section) => (
    <section key={section.title} className="paper-resolution-section">
      <h5>{section.title}</h5>
      <ol>
        {section.articles.map((text) => {
          article += 1;
          return (
            <li key={`${article}:${text}`}>
              <span className="paper-resolution-article">Član {article}.</span> {text}
            </li>
          );
        })}
      </ol>
    </section>
  ));
}

function DocumentFooter({ document }) {
  const votes = document.votes ?? { yes: 0, no: 0 };
  return (
    <footer className="paper-resolution-footer">
      <span>Usvojeno {votes.yes + votes.no > 0 ? `glasovima ${votes.yes} za, ${votes.no} protiv` : 'bez glasova protiv'}</span>
      {document.decided ? <span>{editionMonthLabel(document.decided)}</span> : null}
    </footer>
  );
}

function ChronicleResolutionDocument({ document }) {
  if (!document) return null;
  const sections = document.sections ?? [];
  return (
    <div className="paper-resolution">
      <header className="paper-resolution-head">
        <span className="paper-resolution-emblem" aria-hidden="true">UN</span>
        <div>
          <p>Ujedinjene nacije · Generalna skupština</p>
          <h4>Rezolucija br. {document.number}</h4>
          <strong>{document.title}</strong>
        </div>
      </header>
      <p className="paper-resolution-preamble">
        Generalna skupština{document.proposer ? `, na predlog države ${document.proposer},` : ''} usvaja sljedeću rezoluciju:
      </p>
      {document.preamble ? <blockquote className="paper-resolution-intro">{document.preamble}</blockquote> : null}
      <DocumentSections sections={sections} />
      <DocumentFooter document={document} />
    </div>
  );
}

// U kratkim vestima tekst je sklopljen da ne razvlaci bocnu kolonu.
function ChronicleResolutionToggle({ document }) {
  if (!document) return null;
  const count = (document.sections ?? []).reduce((sum, section) => sum + section.articles.length, 0);
  return (
    <details className="paper-resolution-toggle">
      <summary>Tekst rezolucije{count ? ` (${count} cl.)` : ''}</summary>
      <ChronicleResolutionDocument document={document} />
    </details>
  );
}

export { ChronicleResolutionToggle };
export default ChronicleResolutionDocument;
