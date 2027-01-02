import { useEffect, useState } from 'react';
import { ENGINEER_SKILLS, defaultProfessionWeights, defaultSkillWeights } from '../../../../shared/education/index.js';
import { fetchStateUniversityFocus, saveStateUniversityFocus } from '../../api/simulationEducationApi';
import { profileIcon, profileLabel } from '../../utils/educationUi';
import { describeOwnGuidance, fitToGuidance, sharedGuidance } from '../../utils/universityControlUi';
import { universityCountLabel } from '../../utils/universityFocusUi';
import { EmptyState, ErrorState, GameButton, GameModal, LoadingState, useToast } from '../ui';
import FocusKindTabs from './FocusKindTabs';
import ProfessionWeightFields, { sameProfessions, totalProfessionWeight } from './ProfessionWeightFields';
import SkillWeightFields, { sameWeights, totalWeight } from './SkillWeightFields';

const EVEN = defaultSkillWeights('general');
const listWeights = (weights) => ENGINEER_SKILLS.map(({ key }) => weights[key] ?? 0).join('/');
// Zajedničke težine izabranih, ili null kad nisu iste.
const commonWeights = (entries, same = sameWeights) => (entries.length && entries.every((entry) => entry && same(entry, entries[0])) ? entries[0] : null);

function UniversityPicker({ universities, chosen, disabled, onChange }) {
  const open = universities.filter(({ lock }) => !lock);
  const toggle = (id) => onChange(chosen.includes(id) ? chosen.filter((entry) => entry !== id) : [...chosen, id]);
  const showsState = new Set(universities.map(({ stateId }) => stateId)).size > 1;
  return (
    <div className="ks-focus-list">
      <div className="ks-focus-list-head">
        <strong>Izabrano {chosen.length} od {open.length}</strong>
        <GameButton size="small" disabled={disabled || chosen.length === open.length} onClick={() => onChange(open.map(({ id }) => id))}>Izaberi sve</GameButton>
        <GameButton size="small" disabled={disabled || !chosen.length} onClick={() => onChange([])}>Nijedan</GameButton>
      </div>
      <ul className="ks-scroll">
        {universities.map((university) => (
          <li key={university.id}>
            <label title={university.lock || undefined}>
              <input type="checkbox" checked={chosen.includes(university.id)} disabled={disabled || Boolean(university.lock)} onChange={() => toggle(university.id)} />
              <span>
                <strong>{university.name}</strong>
                <small>{university.cityName}{showsState ? ` · ${university.stateName}` : ''} · nivo {university.level}</small>
                {university.guideline ? (
                  <small title={ENGINEER_SKILLS.map(({ label }) => label).join(' / ')}>
                    <span className="is-goal">smjernica {listWeights(university.guideline.target)}</span> · stvarno {listWeights(university.skillWeights)}
                  </small>
                ) : null}
              </span>
              <span className={`skill-${university.profile}`}>{university.lock || `${profileIcon(university.profile)} ${profileLabel(university.profile)}`}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Usmjerenje za sve ili izabrane univerzitete države sa ekrana Narod (REQ-SW-1479, Issue #1095).
function StateUniversityFocusDialog({ simulationId, stateId, onClose }) {
  const { notify } = useToast();
  const [record, setRecord] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [weights, setWeights] = useState(EVEN);
  const [professions, setProfessions] = useState(defaultProfessionWeights);
  const [kind, setKind] = useState('skills');
  const [error, setError] = useState('');
  const [isBusy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isActive = true;
    setError('');
    fetchStateUniversityFocus(simulationId, stateId).then((next) => {
      if (!isActive) return;
      const open = next.universities.filter(({ lock }) => !lock);
      // Članicama pod smjernicama se nudi njihova smjernica, a ne stvarno usmjerenje, da ga čuvanje ne pretvori u smjernicu.
      const shared = commonWeights(open.map((entry) => entry.guideline?.target ?? entry.skillWeights)) ?? EVEN;
      setRecord(next);
      setChosen(open.map(({ id }) => id));
      setWeights(shared);
      setProfessions(commonWeights(open.map((entry) => entry.professionWeights), sameProfessions) ?? defaultProfessionWeights());
    }).catch((loadError) => isActive && setError(loadError.message));
    return () => { isActive = false; };
  }, [simulationId, stateId, version]);

  // Opseg klizača prati izabrane univerzitete: KF može svakom zadati drugu smjernicu (REQ-SW-1505).
  const { guidance, isMixed } = sharedGuidance(record?.guidance, chosen);
  const fitted = fitToGuidance(weights, guidance);
  const picked = record?.universities.filter(({ id }) => chosen.includes(id)) ?? [];
  const guidesMembers = picked.some(({ isGuided }) => isGuided);
  const guideline = picked.length && picked.every((entry) => entry.guideline)
    ? { tolerance: picked[0].guideline.tolerance, actual: commonWeights(picked.map((entry) => entry.skillWeights)) } : null;

  const total = kind === 'skills' ? totalWeight(fitted) : totalProfessionWeight(professions);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const focus = kind === 'skills' ? { skillWeights: fitted } : { professionWeights: professions };
      const next = await saveStateUniversityFocus(simulationId, stateId, { universityIds: chosen, ...focus });
      notify({ tone: 'green', title: 'Usmjerenje je sačuvano', message: `${universityCountLabel(next.updatedCount)}, važi od sljedećeg poteza.` });
      onClose();
    } catch (saveError) {
      setError(saveError.message);
      setBusy(false);
    }
  };

  return (
    <GameModal isOpen size="wide" title="Usmjeri univerzitete" subtitle="Isto usmjerenje diplomaca za izabrane univerzitete, bez troška." onClose={isBusy ? undefined : onClose}
      footer={record?.universities.length ? (
        <GameButton variant="primary" disabled={isBusy || !chosen.length || total === 0} onClick={save}>
          {isBusy ? 'Čuvanje…' : chosen.length ? `Primijeni ${kind === 'skills' ? '' : 'struke '}na ${universityCountLabel(chosen.length)}` : 'Izaberi univerzitet'}
        </GameButton>
      ) : null}>
      {error ? <ErrorState compact title="Usmjerenje nije sačuvano" message={error} onRetry={record ? undefined : () => setVersion((current) => current + 1)} /> : null}
      {!record ? (error ? null : <LoadingState message="Učitavanje univerziteta…" />)
        : !record.universities.length ? <EmptyState title="Država nema univerzitet" message="Izgradi ga u izabranom gradu na ekranu Narod." /> : (
          <div className="ks-focus-dialog">
            <UniversityPicker universities={record.universities} chosen={chosen} disabled={isBusy} onChange={setChosen} />
            <div>
              <FocusKindTabs kind={kind} onChange={setKind} />
              {kind === 'skills' ? (
            <section className="university-focus" aria-label={guideline ? 'Smjernica za izabrane univerzitete' : 'Usmjerenje diplomaca'}>
              {record.isMinisterSteering ? <p className="so-note">Ministar obrazovanja sam usmjerava univerzitete i može promijeniti ovaj izbor. Isključi mu smjernicu u Vladi ako želiš da ostane.</p> : null}
              {guidesMembers && !record.isMinisterSteering ? <p className="so-note"><strong>Smjernice članicama:</strong> {describeOwnGuidance(false)}</p> : null}
              {isMixed ? <p className="so-note">Izabrani univerziteti nemaju istu smjernicu KF. Svaki će dobiti najbliže usmjerenje u svom dozvoljenom opsegu.</p> : null}
              <SkillWeightFields weights={fitted} disabled={isBusy} guidance={guidance} guideline={guideline} onChange={setWeights} />
            </section>
              ) : (
                <section className="university-focus" aria-label="Struke diplomaca">
                  {record.isMinisterSteering ? <p className="so-note">Ministar obrazovanja usmjerava samo vještine. Struke ostaju kako ih ti zadaš.</p> : null}
                  <ProfessionWeightFields weights={professions} disabled={isBusy} onChange={setProfessions} />
                </section>
              )}
            </div>
          </div>
        )}
    </GameModal>
  );
}

export default StateUniversityFocusDialog;
