import { Link } from 'react-router-dom';
import { OPENING_RULES } from '../../utils/jobOpeningsUi';

// Šta bi slobodnima otvorilo posao, sa jednim klikom do mjesta na kojem se gradi (REQ-SW-1742).
// links: { factory, science, development }; bez linka stoji samo pravilo.
function JobOpeningRules({ links = {} }) {
  return (
    <ul className="ks-job-openings">
      {OPENING_RULES.map((rule) => (
        <li key={rule.key}>
          {links[rule.key] ? <Link to={links[rule.key]}>{rule.label}</Link> : <strong>{rule.label}</strong>}
          <small>{rule.text}</small>
        </li>
      ))}
    </ul>
  );
}

export default JobOpeningRules;
