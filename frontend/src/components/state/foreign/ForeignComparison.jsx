import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { UNKNOWN, buildComparisonGroups, buildPartnerRows } from '../../../utils/foreignStateUi';
import { ErrorState, LoadingState } from '../../ui';

function Value({ children }) {
  return <td className={children === UNKNOWN ? 'ks-tone-quiet' : undefined}>{children}</td>;
}

// Traka je ista za sva poređenja: lijevo smo mi. Brojevi stoje uz nju, pa boja nije jedini znak.
function ShareBar({ share }) {
  return <td className="ks-versus-bar" aria-hidden="true">{share === null ? null : <span><i style={{ width: `${share}%` }} /></span>}</td>;
}

function Partners({ simulationId, partners }) {
  if (!partners.length) return 'nema';
  return partners.map((partner, index) => (
    <Fragment key={partner.stateId}>
      {index ? ', ' : null}
      <Link to={`/simulations/${simulationId}/states/${partner.stateId}`} title={partner.labels.join(', ') || undefined}>{partner.name}</Link>
    </Fragment>
  ));
}

// „Mi i oni“ (REQ-SW-1391): javni podaci obje države u istom redu. Šta nije javno, piše da nije poznato.
function ForeignComparison({ simulationId, comparison, ownLabel, error, isLoading, onRetry }) {
  if (!comparison) {
    return (
      <section className="ks-plate ks-versus" aria-label="Mi i oni">
        <h2>Mi i oni</h2>
        {error ? <ErrorState compact title="Poređenje nije učitano" message={error.message} onRetry={onRetry} isRetrying={isLoading} /> : <LoadingState message="Učitavanje poređenja…" />}
      </section>
    );
  }
  const { own, other } = comparison;
  return (
    <section className="ks-plate ks-scroll ks-versus" aria-label="Mi i oni" style={{ '--ks-mi': own.color ?? undefined, '--ks-oni': other.color ?? undefined }}>
      <table>
        <thead>
          <tr>
            <td><h2>Mi i oni</h2></td>
            <th scope="col"><span className="ks-swatch is-own" aria-hidden="true" />{ownLabel ?? own.name}</th>
            <td aria-hidden="true" />
            <th scope="col"><span className="ks-swatch" aria-hidden="true" />{other.name}</th>
          </tr>
        </thead>
        {buildComparisonGroups(comparison).map((group) => (
          <tbody key={group.key}>
            <tr><th scope="rowgroup" colSpan={4}>{group.label}{group.key === 'economy' && other.closedTurn !== null ? <small> · prihod i BDP iz poteza {other.closedTurn}</small> : null}</th></tr>
            {group.rows.map((row) => (
              <tr key={row.key}><th scope="row">{row.label}</th><Value>{row.own}</Value><ShareBar share={row.share} /><Value>{row.other}</Value></tr>
            ))}
          </tbody>
        ))}
        <tbody>
          <tr><th scope="rowgroup" colSpan={4}>Saveznici i sporazumi</th></tr>
          {buildPartnerRows(comparison).map((row) => (
            <tr key={row.key} className="ks-versus-names">
              <th scope="row">{row.label}</th>
              <td><Partners simulationId={simulationId} partners={row.own} /></td><td aria-hidden="true" />
              <td><Partners simulationId={simulationId} partners={row.other} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default ForeignComparison;
