import { CONTRIBUTION_BASIS_LABEL, describeOfferPreview } from '../../utils/memberRightsUi';
import { useState } from 'react';
import { normalizeWeaponLimits } from '../../../../shared/confederation/weaponLimitPolicy.js';
import { weaponLimitFields } from '../../utils/confederationRulesUi';
import { FOREIGN_AUTONOMY_OPTIONS, UNIVERSITY_CONTROL_OPTIONS } from '../../utils/universityControlUi';
import { resolveUniversityControl } from '../../../../shared/confederation/universityControlPolicy.js';
import { resolveForeignAutonomy } from '../../../../shared/confederation/foreignAutonomyPolicy.js';
import WeaponLimitFields from '../state/WeaponLimitFields';
import { GameButton } from '../ui';

// Predlog uslova clanice ka KF (REQ-SW-662): doprinos i prava, zatim salje premijeru. Pregled ponude KF
// (REQ-SW-1311) kaze koliko KF sada prihvata i unaprijed upisuje taj doprinos.
function RightsProposeActions({ decision, busy, onAnswer, deferButton }) {
  const current = Number(decision.payload?.currentContributionPercent ?? decision.payload?.contributionPercent ?? 0);
  const currentRules = decision.payload?.currentRules ?? decision.payload?.rules ?? {
    unAllowed: true, armyAllowed: true, armyLimit: null
  };
  const offer = describeOfferPreview(decision.payload?.offerPreview, current);
  const [contribution, setContribution] = useState(String(offer.suggestedPercent));
  const [unAllowed, setUnAllowed] = useState(Boolean(currentRules.unAllowed));
  const [armyAllowed, setArmyAllowed] = useState(Boolean(currentRules.armyAllowed));
  const [armyLimit, setArmyLimit] = useState(
    currentRules.armyLimit == null ? '' : String(currentRules.armyLimit)
  );
  const [universityControl, setUniversityControl] = useState(resolveUniversityControl(currentRules));
  const [foreignAutonomy, setForeignAutonomy] = useState(resolveForeignAutonomy(currentRules));
  const [weapons, setWeapons] = useState(() => weaponLimitFields(currentRules));
  const hasWeaponLimits = Object.keys(weapons).length > 0;
  const weaponRequest = normalizeWeaponLimits(weapons);
  const percent = Number(contribution);
  const valid = contribution !== '' && Number.isFinite(percent) && percent >= 0 && percent <= 100 && !weaponRequest.error;

  const submit = () => {
    if (!valid) return;
    onAnswer('confirm', {
      contributionPercent: percent,
      rules: {
        unAllowed,
        armyAllowed,
        armyLimit: armyAllowed && armyLimit !== '' ? Number(armyLimit) : null,
        universityControl,
        foreignAutonomy,
        ...(hasWeaponLimits ? { weaponLimits: weaponRequest.limits } : {})
      }
    });
  };

  return (
    <div className="gov-decision-actions has-fields">
      {offer.text ? (
        <p className={`so-note rights-offer-preview${offer.canConcede ? '' : ' is-warning'}`} role="status">
          Trenutni doprinos {current}%. {offer.text}
        </p>
      ) : null}
      <label className="gov-decision-field">
        <span>Doprinos KF ({CONTRIBUTION_BASIS_LABEL})</span>
        <input type="number" min={0} max={100} value={contribution} disabled={busy}
          onChange={(event) => setContribution(event.target.value)} />
      </label>
      <label className="gov-decision-check">
        <input type="checkbox" checked={unAllowed} disabled={busy} onChange={(event) => setUnAllowed(event.target.checked)} />
        <span>Dozvoli članstvo u UN</span>
      </label>
      <label className="gov-decision-check">
        <input type="checkbox" checked={armyAllowed} disabled={busy} onChange={(event) => setArmyAllowed(event.target.checked)} />
        <span>Dozvoli sopstvenu vojsku</span>
      </label>
      <label className="gov-decision-field">
        <span>Univerziteti republike (KF ustupa najviše jedan stepen po pregovoru)</span>
        <select value={universityControl} disabled={busy} onChange={(event) => setUniversityControl(event.target.value)}>
          {UNIVERSITY_CONTROL_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="gov-decision-field">
        <span>Spoljni poslovi: samostalnost prema državama van KF (KF ustupa najviše jedan nivo po pregovoru)</span>
        <select value={foreignAutonomy} disabled={busy} onChange={(event) => setForeignAutonomy(event.target.value)}>
          {FOREIGN_AUTONOMY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      {armyAllowed ? (
        <label className="gov-decision-field">
          <span>Limit vojnika (prazno = bez limita)</span>
          <input type="number" min={0} value={armyLimit} disabled={busy}
            onChange={(event) => setArmyLimit(event.target.value)} />
        </label>
      ) : null}
      {armyAllowed && hasWeaponLimits ? (
        <fieldset className="member-weapon-limits">
          <legend>Najviše teškog naoružanja: KF najlakše daje oklopna vozila, a najteže avione</legend>
          <WeaponLimitFields values={weapons} disabled={busy}
            onChange={(category, value) => setWeapons((current) => ({ ...current, [category]: value }))} />
        </fieldset>
      ) : null}
      {weaponRequest.error ? <p className="form-message error" role="alert">{weaponRequest.error}</p> : null}
      <div className="gov-decision-buttons">
        <GameButton variant="primary" disabled={busy || !valid} onClick={submit}>Pošalji premijeru KF</GameButton>
        <GameButton variant="ghost" disabled={busy} onClick={() => onAnswer('reject')}>Preskoči ovaj put</GameButton>
        {deferButton}
      </div>
    </div>
  );
}

export default RightsProposeActions;
