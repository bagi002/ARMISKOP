import { Link, useSearchParams } from 'react-router-dom';
import { buildWarCourse } from '../../utils/warDossierUi';
import { carryMapReturn } from '../../utils/warScreenUi';
import BattleSideSwatch from '../battle/BattleSideSwatch';

// Tok rata po bitkama (REQ-SW-1451): ko je pobijedio i ko drži zemlju druge strane. Boja je ista kao na mapi, a ishod piše.
function WarCourse({ simulationId, war, battles, colors, emptyHint, onOpenArchive }) {
  const [searchParams] = useSearchParams();
  const course = buildWarCourse({ battles, war });
  return (
    <section className="ks-plate ks-war-course" aria-label="Tok rata">
      <header>
        <h2>Tok rata</h2>
        {course.steps.length ? <p>{course.score}</p> : null}
        {course.held ? (
          <p className="ks-war-held">Zemlja druge strane:
            {course.held.map((entry) => <span key={entry.side}><BattleSideSwatch color={colors[entry.side]} />{entry.name} drži <b>{entry.text}</b></span>)}
          </p>
        ) : null}
      </header>
      {course.steps.length ? (
        <ol>
          {course.earlier ? <li className="is-earlier"><button type="button" className="ks-link" onClick={onOpenArchive}>Ranije bitke: {course.earlier}</button></li> : null}
          {course.steps.map((step) => (
            <li key={step.id} className={step.isActive ? 'is-active' : undefined}>
              <i aria-hidden="true" style={step.winner ? { '--war-side-color': colors[step.winner] } : undefined} />
              <Link to={carryMapReturn(`/simulations/${simulationId}/wars/${war.id}/battles/${step.id}`, searchParams)}>{step.number}. {step.name}</Link>
              <strong title={step.reason ?? undefined}>{step.result}</strong>
              {step.territory ? <span>{step.territory}</span> : null}
              <span>{step.date}</span>
            </li>
          ))}
        </ol>
      ) : <p className="ks-tone-quiet">Još nema bitaka. {emptyHint}</p>}
    </section>
  );
}

export default WarCourse;
