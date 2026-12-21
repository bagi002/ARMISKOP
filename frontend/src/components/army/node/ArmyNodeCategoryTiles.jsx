import ArmyFillBar from '../ArmyFillBar';
import { buildNodeCategoryTiles } from '../../../utils/armyNodeFormationUi';
import { ALL_CATEGORIES } from '../../../utils/armyPageViewsUi';
import { addShortageCover } from '../../../utils/armyUnitShortageUi';
import ArmyShortageNote from './ArmyShortageNote';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';

function resolveTileTone(tile) {
  if (tile.excess > 0) return 'is-over';
  if (tile.missing > 0) return 'is-missing';
  return tile.maximum > 0 ? 'is-full' : '';
}

function resolveTileNote(tile) {
  if (tile.excess > 0) return `višak ${formatRoundedNumber(tile.excess)}`;
  return `${formatRoundedNumber(tile.share)}%`;
}

// Jedan red plocica kategorija cvora: komadi (uz maksimum formacije), poeni i manjak; klik bira
// kategoriju tabele naoruzanja (REQ-SW-286, REQ-SW-318, REQ-SW-483).
function ArmyNodeCategoryTiles({ node, formation, groups, incomingByNode, activeCategory = null, onSelectCategory }) {
  const tiles = addShortageCover(buildNodeCategoryTiles(node, formation), { node, groups, incomingByNode });
  if (tiles.length === 0) return null;

  return (
    <div className="army-cat-tiles" role="group" aria-label="Kategorije naoružanja čvora">
      <button
        type="button"
        aria-pressed={activeCategory === ALL_CATEGORIES}
        className={`army-cat-tile is-all${activeCategory === ALL_CATEGORIES ? ' active' : ''}`}
        onClick={() => onSelectCategory(ALL_CATEGORIES)}
      >
        <span className="army-cat-label">Sve</span>
        <strong>{formatRoundedNumber(node.totalWeaponCount ?? 0)}</strong>
        <span className="army-cat-meta">{formatWeaponStat(node.points ?? 0)} p</span>
      </button>
      {tiles.map((tile) => {
        const barWidth = tile.maximum > 0 ? Math.min(100, (tile.count / tile.maximum) * 100) : Math.min(100, tile.share);
        return (
          <button
            key={tile.key}
            type="button"
            aria-pressed={activeCategory === tile.label}
            className={`army-cat-tile ${resolveTileTone(tile)}${activeCategory === tile.label ? ' active' : ''}`}
            title={tile.maximum > 0 ? `${tile.label}: ${formatRoundedNumber(tile.count)} od ${formatRoundedNumber(tile.maximum)} po formaciji` : tile.label}
            disabled={tile.count === 0}
            onClick={() => onSelectCategory(tile.label)}
          >
            <span className="army-cat-label">{tile.label}</span>
            <strong>
              {formatRoundedNumber(tile.count)}
              {tile.maximum > 0 ? <small> / {formatRoundedNumber(tile.maximum)}</small> : null}
            </strong>
            <ArmyFillBar ratio={barWidth / 100} label={tile.maximum > 0 ? "Popuna kategorije" : "Udio u poenima"} showLabel={false} />
            <span className="army-cat-meta">{formatWeaponStat(tile.points)} p{tile.missing > 0 ? null : <> · <em>{resolveTileNote(tile)}</em></>}</span>
            <ArmyShortageNote row={tile} />
          </button>
        );
      })}
    </div>
  );
}

export default ArmyNodeCategoryTiles;
