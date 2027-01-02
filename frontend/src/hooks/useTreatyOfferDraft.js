import { useState } from 'react';
import { TREATY_KINDS } from '../utils/diplomacyUi';
import { confederationTreatyBlock, firstAllowedKind, offerDenial } from '../utils/diplomacyLimitsUi';

const KIND_KEYS = Object.keys(TREATY_KINDS);

// Nacrt ponude sporazuma (REQ-SW-364, REQ-SW-910), isti za postojeći obrazac i Komandni sto.
function useTreatyOfferDraft({ initialTargetId, initialKind = 'non_aggression', stateId, states, limits, onSubmit }) {
  const targets = states.filter((state) => state.id !== stateId && !confederationTreatyBlock(limits, state.id));
  const [toStateId, setToStateId] = useState(targets.find((state) => state.id === initialTargetId)?.id ?? targets[0]?.id ?? '');
  const [kind, setKind] = useState(() => firstAllowedKind(limits, toStateId, [initialKind, 'non_aggression', ...KIND_KEYS]));
  const [durationTurns, setDurationTurns] = useState(TREATY_KINDS[kind].minTurns);
  const [direction, setDirection] = useState('mutual');
  const definition = TREATY_KINDS[kind];

  const changeKind = (nextKind) => {
    setKind(nextKind);
    if (TREATY_KINDS[nextKind].minTurns !== null) setDurationTurns(TREATY_KINDS[nextKind].minTurns);
  };
  const submit = () => {
    const terms = {};
    if (definition.minTurns !== null) terms.durationTurns = Number(durationTurns);
    if (kind === 'passage') terms.direction = direction;
    onSubmit({ kind, fromStateId: stateId, toStateId: Number(toStateId), terms });
  };

  return {
    targets, toStateId, setToStateId, kind, changeKind, durationTurns, setDurationTurns, direction, setDirection, definition, submit,
    denial: offerDenial(limits, toStateId, kind),
    kinds: Object.entries(TREATY_KINDS).map(([key, item]) => {
      const blocked = Boolean(offerDenial(limits, toStateId, key));
      return { key, blocked, label: `${item.label}${blocked ? ' (nije dozvoljeno)' : ''}` };
    })
  };
}

export default useTreatyOfferDraft;
