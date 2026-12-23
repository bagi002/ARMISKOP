import { MAP_BRANCHES } from '../../utils/mapBranchFilterUi';

// Izbor vida vojske uz „Jedinice“ (REQ-SW-1418). Kad su jedinice sakrivene, izbor čeka njihov povratak.
function MapBranchFilter({ branch, isDisabled, onChange, className = 'ks-map-command' }) {
  return MAP_BRANCHES.map(({ key, label, title }) => (
    <button key={key} type="button" className={`${className}${className === 'map-tool' && branch === key ? ' is-on' : ''}`}
      aria-pressed={branch === key} disabled={isDisabled} title={title} onClick={() => onChange(key)}
      data-map-control={`branch-${key}`}>
      {label}
    </button>
  ));
}

export default MapBranchFilter;
