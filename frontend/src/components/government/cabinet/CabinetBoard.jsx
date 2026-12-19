import { groupBonusTexts, ministryColor } from '../../../utils/governmentUi';
import { GamePanel } from '../../ui';
import CabinetSeatCard from './CabinetSeatCard';

// Sema vlade (REQ-SW-624; izgled sheme iz REQ-SW-311 u stilu kita): premijer na vrhu, linija grananja,
// ministri u jednom redu i sta cijela vlada daje drzavi. Klik otvara resor; prazno mjesto odmah nudi kandidate.
function CabinetBoard({ cabinet, bonusTexts, canEdit, onOpen }) {
  const groups = groupBonusTexts(bonusTexts ?? []);
  return (
    <GamePanel className="gov-cabinet" eyebrow="Kabinet" title="Vlada" accent="gold" chamfered={false}>
      <div className="gov-chart">
        {cabinet.premier ? <div className="gov-chart-premier"><CabinetSeatCard seat={cabinet.premier} canEdit={canEdit} onOpen={onOpen} /></div> : null}
        <div className="gov-chart-branch" aria-hidden="true" />
        <div className="gov-chart-ministries">
          {cabinet.ministers.map((seat) => <CabinetSeatCard key={seat.key} seat={seat} canEdit={canEdit} onOpen={onOpen} />)}
        </div>
      </div>
      <div className="gov-gives-row">
        <span className="ui-eyebrow">Vlada daje državi</span>
        {groups.length === 0 ? <span className="so-note">Još ništa: imenuj ministre.</span> : (
          <ul>
            {groups.flatMap((group) => group.items.map((bonus) => (
              <li key={bonus.key} style={{ '--gov-color': ministryColor(group.key) }}>{bonus.text}</li>
            )))}
          </ul>
        )}
      </div>
    </GamePanel>
  );
}

export default CabinetBoard;
