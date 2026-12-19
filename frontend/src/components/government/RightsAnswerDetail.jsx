import { describeAnswerChange, describeAnswerDecline } from '../../../../shared/confederation/index.js';

const TONES = {
  'Predlog odbijen': 'is-red', 'Predlog prihvaćen djelimično': 'is-gold', 'Predlog prihvaćen u cjelini': 'is-green',
  // Stari zapisi iz baze sa tekstom bez dijakritika.
  'Predlog prihvacen djelimicno': 'is-gold', 'Predlog prihvacen u cjelini': 'is-green'
};

function Section({ title, items }) {
  if (!items.length) return null;
  return (
    <section className="rights-answer-section">
      <h4>{title}</h4>
      <ul>{items.map((text) => <li key={text}>{text}</li>)}</ul>
    </section>
  );
}

// Pregledan odgovor KF na predlog uslova (Issue #336, REQ-SW-852): odluka, dato (prije -> poslije), odbijeno, posljedice.
function RightsAnswerDetail({ detail, note = null }) {
  const granted = detail.granted.map(describeAnswerChange);
  const declined = detail.declined.map(describeAnswerDecline);
  const noDetails = !granted.length && !declined.length;
  return (
    <div className="rights-answer">
      <strong className={`rights-answer-headline ${TONES[detail.headline] ?? ''}`}>{detail.headline}</strong>
      {detail.asked.length ? <p className="rights-answer-asked">Tražio si: {detail.asked.join(', ')}.</p> : null}
      <Section title="Dato (prije -> poslije)" items={granted} />
      <Section title="Odbijeno" items={declined} />
      {noDetails && !detail.asked.length ? <p className="rights-answer-asked">Ništa od traženog nije dato.</p> : null}
      {note ? <p className="rights-answer-note"><b>Posljedice:</b> {note}</p> : null}
    </div>
  );
}

export default RightsAnswerDetail;
