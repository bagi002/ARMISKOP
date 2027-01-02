import { describeBranchEffect, describeKeepers, describePlateau, describeRank } from '../../utils/scienceUi';
import { FillBar } from '../ui';

// Grane države: nivo, šta donosi, koliko istraživača ga čuva i koliko je blizu plafona (REQ-SW-1624).
function TechnologyBranches({ branches }) {
  return (
    <ul className="science-branches">
      {branches.map((branch) => {
        const plateau = describePlateau(branch);
        return (
          <li key={branch.key}>
            <p><strong>{branch.label}</strong> <span>Nv. {branch.level}</span></p>
            <FillBar ratio={branch.progressPercent / 100} tone={branch.isHeld ? 'good' : 'bad'} label={`${branch.label}: put do nivoa ${branch.level + 1}`} />
            <small>{describeBranchEffect(branch)}</small>
            <small>{describeKeepers(branch)}</small>
            <small className="ui-muted">{describeRank(branch)}</small>
            {branch.isHeld ? null : <small className="negative">Nivo će pasti: istraživači ne nadoknađuju zastarijevanje.</small>}
            {plateau ? <small className="negative">{plateau}</small> : null}
          </li>
        );
      })}
    </ul>
  );
}

export default TechnologyBranches;
