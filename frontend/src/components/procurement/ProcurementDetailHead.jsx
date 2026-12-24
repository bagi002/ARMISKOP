import { Chip } from '../ui';

// Zaglavlje detalja nabavke (REQ-SW-1050): ponuda, tender, pregovor i ugovor dijele isti raspored. Naslov, red
// porijekla, status kao tekst uz ton, radnje desno i jedan red činjenica. `headingRef` prima fokus poslije radnje
// koja skloni dugme sa kojeg je krenula (izbor ponude, otkaz, raspisivanje). `media` je slika lijevo od naslova.
function ProcurementDetailHead({ title, meta, status, actions, facts = [], headingRef, media = null, as: Heading = 'h3' }) {
  return (
    <header className="procurement-detail-head">
      <div className="procurement-detail-identity">
        {media}
        <div className="procurement-detail-title">
          <Heading ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="ui-title">{title}</Heading>
          {meta ? <p className="procurement-detail-meta">{meta}</p> : null}
        </div>
        {status || actions ? (
          <div className="procurement-detail-actions">
            {status ? <Chip tone={status.tone}>{status.label}</Chip> : null}
            {actions}
          </div>
        ) : null}
      </div>
      {facts.length > 0 ? (
        <dl className="procurement-detail-facts">
          {facts.map((fact) => (
            <div key={fact.key} className={fact.tone === 'red' ? 'is-alert' : undefined}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </header>
  );
}

export default ProcurementDetailHead;
