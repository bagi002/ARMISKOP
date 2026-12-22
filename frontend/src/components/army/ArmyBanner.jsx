import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import ArmyDeleteAction from '../ArmyDeleteAction';
import ArmyNameEditor from '../ArmyNameEditor';
import StateOwnerChip from '../StateOwnerChip';
import ArmyBaseCitySelect from './ArmyBaseCitySelect';
import ArmyDeskHead from './ArmyDeskHead';
import ArmyFillBar from './ArmyFillBar';
import { Chip, GameButton } from '../ui';
import { buildNodeFormation } from '../../utils/armyNodeFormationUi';
import { resolveArmyEngagements } from '../../utils/armyReviewUi';
import { statePath } from '../../utils/cityEconomyUi';
import { buildArmyHeaderTiles } from '../../utils/armyDossierUi';
import { resolveArmyCrumb, resolveArmyMapLink } from '../../utils/armyScreenUi';
import { marketReturnPath } from '../../utils/marketDeskUi';
import { armyBattleLinks } from '../../utils/warDeskUi';
import { DEFAULT_STATE_COLOR } from '../../utils/stateOverviewUi';

// Zaglavlje vojske u varijanti Štab (REQ-SW-482, REQ-SW-588, REQ-SW-957): putanja "Moje vojske › ime", ime sa
// promjenom (REQ-SW-460), država vlasnik, stanje bitke, popunjenost i bazni grad, povratak na mapu (?from=, #456),
// glavna radnja "Naruči naoružanje" i sažeti pokazatelji vojske. Partija, datum i budžet države su u HUD-u.
function ArmyBanner({ army, simulationId, holdingCount, unitCount, commandCenter, onOpenAddWeapon, marketLink, tabs = null }) {
  const { pathname, search } = useLocation();
  const [searchParams] = useSearchParams();
  const { usesSeats, ownsState } = useMultiplayer();
  const [name, setName] = useState(army.name);
  const crumb = resolveArmyCrumb(simulationId, { usesSeats: usesSeats && ownsState(army.stateId), searchParams, explicitList: Boolean(tabs) });
  const marketBack = marketReturnPath(searchParams, simulationId);
  const mapLink = resolveArmyMapLink(searchParams, simulationId, army.hasMap);
  const formation = buildNodeFormation(commandCenter?.index, commandCenter?.rootNode);
  const battles = resolveArmyEngagements(army.groups);
  const battleLinks = armyBattleLinks(army.groups, simulationId, pathname + search);
  const facts = buildArmyHeaderTiles(army, { holdingCount, unitCount });

  const factList = (
    <dl className="army-head-facts">
      {facts.map((fact) => (
        <div key={fact.key} className={fact.tone === 'red' ? 'is-negative' : undefined}>
          <dt>{fact.label}</dt>
          <dd>{fact.value}{fact.hint ? <small>{fact.hint}</small> : null}</dd>
        </div>
      ))}
    </dl>
  );

  const color = army.stateColor || DEFAULT_STATE_COLOR;
  const title = <ArmyNameEditor key={army.id} army={army} simulationId={simulationId} onRenamed={setName} />;
  const relation = (
    <>
      <span className="army-head-state">
        <span className="army-head-state-mark" aria-hidden="true" style={{ '--army-state-color': color }} />
        Država <Link to={statePath(simulationId, army.stateId)}>{army.stateName}</Link>
      </span>
      <StateOwnerChip stateId={army.stateId} />
      {battleLinks.length ? (
        <details className="army-engagements">
          <summary>Bitke u toku ({battles})</summary>
          <ul>{battleLinks.map(({ id, name: battleName, to }) => <li key={id}><Link to={to}>{battleName}</Link></li>)}</ul>
        </details>
      ) : <Chip tone={battles ? 'red' : 'green'}>{battles ? `U bitci · ${battles}` : 'Van bitke'}</Chip>}
      <ArmyFillBar ratio={formation?.fillRatio} missing={formation?.missing} className="army-banner-fill" />
      <ArmyBaseCitySelect army={army} simulationId={simulationId} />
    </>
  );
  const back = (
    <>
      {marketBack ? <GameButton size="small" variant="secondary" to={marketBack}>Nazad na nabavku</GameButton> : null}
      {mapLink ? <GameButton size="small" variant="secondary" to={mapLink.to}>{mapLink.label}</GameButton> : null}
    </>
  );
  const actions = (
    <>
      <ArmyDeleteAction army={army} simulationId={simulationId} />
      <GameButton variant="primary" to={marketLink} onClick={marketLink ? undefined : onOpenAddWeapon}>Naruči naoružanje</GameButton>
    </>
  );

  if (tabs) {
    return <ArmyDeskHead crumb={crumb} name={name} title={title} relation={relation} tabs={tabs} facts={factList} back={back} actions={actions} color={color} />;
  }

  return (
    <header className="army-head" style={{ '--army-state-color': color }}>
      <nav className="army-crumbs" aria-label="Putanja">
        <Link to={crumb.to}>{crumb.label}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{name}</span>
      </nav>
      <div className="army-head-identity">
        <div className="army-head-title">
          {title}
          <div className="army-head-relation">{relation}</div>
        </div>
        <div className="army-head-actions">{back}{actions}</div>
      </div>
      {factList}
    </header>
  );
}

export default ArmyBanner;
