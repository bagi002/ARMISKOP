import { Link } from 'react-router-dom';
import ArmyDeleteAction from '../ArmyDeleteAction';
import ArmyNameEditor from '../ArmyNameEditor';
import DossierHeader from '../dossier/DossierHeader';
import StateOwnerChip from '../StateOwnerChip';
import ArmyBaseCitySelect from './ArmyBaseCitySelect';
import { GameButton, Chip } from '../ui';
import ArmyFillBar from './ArmyFillBar';
import { buildNodeFormation } from '../../utils/armyNodeFormationUi';
import { resolveArmyEngagements } from '../../utils/armyReviewUi';
import { statePath } from '../../utils/cityEconomyUi';
import { buildArmyHeaderTiles } from '../../utils/armyDossierUi';
import { DEFAULT_STATE_COLOR, resolveStateInitials } from '../../utils/stateOverviewUi';

// Dosije vojske u boji drzave vlasnika (REQ-SW-482, REQ-SW-588): ime (promjena imena), drzava, baza,
// novac, sastav i ljudstvo kao StatTile, brisanje prazne vojske i glavna akcija "Naruci naoruzanje".
function ArmyBanner({ army, simulation, simulationId, holdingCount, unitCount, commandCenter, onOpenAddWeapon }) {
  const formation = buildNodeFormation(commandCenter?.index, commandCenter?.rootNode);
  const battles = resolveArmyEngagements(army.groups);
  const links = (
    <>
      <Link to={`/simulations/${simulationId}/armies`}>Vojske</Link>
      <Link to={statePath(simulationId, army.stateId)}>Drzava</Link>
      {army.hasMap ? <Link to={`/simulations/${simulationId}/map`}>Mapa</Link> : null}
    </>
  );
  const relation = (
    <>
      <span>Vojska drzave <Link to={statePath(simulationId, army.stateId)}>{army.stateName}</Link></span>
      <StateOwnerChip stateId={army.stateId} />
      <Chip tone={battles ? 'red' : 'green'}>{battles ? `U bitci · ${battles}` : 'Van bitke'}</Chip>
      <ArmyFillBar ratio={formation?.fillRatio} className="army-banner-fill" />
      <ArmyBaseCitySelect army={army} simulationId={simulationId} />
    </>
  );
  const actions = (
    <>
      <ArmyDeleteAction army={army} simulationId={simulationId} />
      <GameButton variant="primary" onClick={onOpenAddWeapon}>Naruci naoruzanje</GameButton>
    </>
  );
  return (
    <DossierHeader
      color={army.stateColor || DEFAULT_STATE_COLOR}
      emblem={resolveStateInitials(army.name)}
      eyebrow={`${simulation?.name ?? ''} · Dosije vojske`}
      titleSlot={<ArmyNameEditor key={army.id} army={army} simulationId={simulationId} />}
      relation={relation}
      links={links}
      actions={actions}
      tiles={buildArmyHeaderTiles(army, { holdingCount, unitCount })}
    />
  );
}

export default ArmyBanner;
