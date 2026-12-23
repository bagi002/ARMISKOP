import { editionMonthLabel } from '../../utils/chronicleUi';

// Cijeli tekst usvojene UN rezolucije (REQ-SW-315): zaglavlje, preambula, članovi i ishod glasanja, kao dijelovi koji teku kroz kolone.
function PaperDocumentHead({ document }) {
  return (
    <header className="paper-resolution-head">
      <span className="paper-resolution-emblem" aria-hidden="true">UN</span>
      <p>Ujedinjene nacije · Generalna skupština</p>
      <h4>Rezolucija br. {document.number}</h4>
      <strong>{document.title}</strong>
      <p className="paper-resolution-preamble">
        Generalna skupština{document.proposer ? `, na predlog države ${document.proposer},` : ''} usvaja sljedeću rezoluciju:
      </p>
      {document.preamble ? <blockquote className="paper-resolution-intro">{document.preamble}</blockquote> : null}
    </header>
  );
}

function PaperDocumentFoot({ document, isEmpty }) {
  const votes = document.votes ?? { yes: 0, no: 0 };
  return (
    <footer className="paper-resolution-footer">
      {isEmpty ? <p>Rezolucija nema obavezujućih odredbi; usvojena je kao izjava članica.</p> : null}
      <span>Usvojeno {votes.yes + votes.no > 0 ? `glasovima ${votes.yes} za, ${votes.no} protiv` : 'bez glasova protiv'}</span>
      {document.decided ? <span>{editionMonthLabel(document.decided)}</span> : null}
    </footer>
  );
}

export { PaperDocumentFoot, PaperDocumentHead };
