// Saglasnost na zahtjeve drugih drzava i konfederacija (REQ-SW-439, REQ-SW-441): ciste funkcije.
import { allowsForeignNation, decideIndependenceResponse, describeJoinVotes } from '../confederation/index.js';
import { resolveMemberLeaveFloor } from '../confederation/memberLeveragePolicy.js';
import {
  DEFAULT_MEMBER_STANCE,
  LOYAL_DESIRE_MAX,
  normalizeMemberStance
} from '../confederation/memberStancePolicy.js';

function verdict(accept, reason) {
  return { accept, reason };
}

function decideAllianceCall({ relation, militaryBalance }, params) {
  if (relation < params.joinWarRelation) return verdict(false, `odnos ${Math.round(relation)} < ${params.joinWarRelation}`);
  if (militaryBalance <= 0) return verdict(false, 'vojna kasa je prazna');
  return verdict(true, `odnos ${Math.round(relation)}`);
}

// Zahtjev za kredit od nas: foreignBalance i foreignMandatory su nasa spoljna kasa i njene obaveze po potezu.
function decideCreditRequest({ relation, amount, foreignBalance, foreignMandatory }, params) {
  if (relation < params.creditRelation) return verdict(false, `odnos ${Math.round(relation)} < ${params.creditRelation}`);
  if (amount > Math.max(0, foreignBalance) * params.creditMaxPercent / 100) {
    return verdict(false, `iznos je više od ${params.creditMaxPercent}% spoljne kase`);
  }
  if (foreignBalance - amount < Math.max(0, foreignMandatory) * params.creditKeepTurns) {
    return verdict(false, `ne ostaju obaveze za ${params.creditKeepTurns} poteza`);
  }
  return verdict(true, `odnos ${Math.round(relation)}, iznos u granicama spoljne kase`);
}

function decideCreditOffer({ interestPercent, needsMoney }, params) {
  if (interestPercent > params.maxCreditInterestPercent) {
    return verdict(false, `kamata ${interestPercent}% > ${params.maxCreditInterestPercent}%`);
  }
  if (!needsMoney) return verdict(false, 'kase pokrivaju obaveze i nema ulaganja koje čeka novac');
  return verdict(true, `kamata ${interestPercent}%, novac je potreban`);
}

// Pristup konfederaciji (REQ-SW-720, REQ-SW-733): odnos iznad praga, ista nacija (ili zastita u ratu / idealni
// uslovi za drugu naciju) i 2/3 glasova clanica. sameNation undefined = stari pozivi (bez provjere nacije).
// tally: tallyJoinVotes ili null kada glasanje nije ucitano.
function decideConfederationJoin({ relation, sameNation, applicantAtWar = false, tally = null }, params) {
  // Ustanak na nasoj teritoriji (REQ-SW-797): interes je kontrola teritorije, opsti prag odnosa ne vazi.
  if (tally?.uprising) {
    const votes = describeJoinVotes(tally);
    return tally.passed ? verdict(true, `ustanak na našoj teritoriji, ${votes}`) : verdict(false, `ustanak na našoj teritoriji, ${votes}`);
  }
  const threshold = params.confederationRelation;
  if (relation < threshold) return verdict(false, `odnos ${Math.round(relation)} < ${threshold}`);
  if (sameNation === false && !allowsForeignNation({ relation, threshold, applicantAtWar, allFriendly: tally?.allFriendly })) {
    return verdict(false, `druga nacija: suverena država ne ulazi u našu konfederaciju (odnos ${Math.round(relation)})`);
  }
  const votes = tally ? `, ${describeJoinVotes(tally)}` : '';
  if (tally && !tally.passed) return verdict(false, `odnos ${Math.round(relation)}${votes}`);
  const why = sameNation ? ', ista nacija' : sameNation === false ? (applicantAtWar ? ', zaštita države u ratu' : ', sve članice za') : '';
  return verdict(true, `odnos ${Math.round(relation)}${why}${votes}`);
}

function resolveMemberStance(membership) {
  return normalizeMemberStance(membership?.stance ?? membership).stance ?? DEFAULT_MEMBER_STANCE;
}

// membership moze nositi kontinuum stava (REQ-SW-668 / REQ-SW-669) i snagu clanice 0..100 (REQ-SW-671).
// kinStates: samostalne drzave iste titularne nacije [{ stateId, name, relation }] (REQ-SW-645).
function planConfederation({ membership, candidates, pendingJoin, kinStates = [], atWar = false }, params) {
  if (membership) {
    const stance = resolveMemberStance(membership);
    if (stance.independenceDesire <= LOYAL_DESIRE_MAX) {
      return {
        action: null,
        reason: `Članica ${membership.name} ima nisku želju za nezavisnošću (${stance.independenceDesire}%).`
      };
    }

    const leaveFloor = resolveMemberLeaveFloor({
      stance,
      strength: membership.strength,
      leaveRelation: params.leaveRelation
    });
    if (leaveFloor !== null && membership.relation < leaveFloor) {
      return {
        action: 'declare_independence',
        reason: `${membership.name}: odnos ${Math.round(membership.relation)} < ${leaveFloor} (želja ${stance.independenceDesire}%), proglašenje nezavisnosti`
      };
    }

    const allowKinExit = params.leaveForKinState !== false
      && stance.powerBias <= 0
      && stance.independenceDesire > LOYAL_DESIRE_MAX;
    if (allowKinExit && kinStates.length > 0) {
      const kin = [...kinStates].sort((left, right) => right.relation - left.relation)[0];
      return {
        action: 'declare_independence',
        reason: `${membership.name}: postoji samostalna ${kin.name} iste nacionalnosti (odnos ${Math.round(kin.relation)}), tezi nezavisnosti radi ujedinjenja`
      };
    }
    return {
      action: null,
      reason: `Članica konfederacije ${membership.name}, doprinos ${membership.contributionPercent}%, želja nezavisnosti ${stance.independenceDesire}%.`
    };
  }
  if (!params.joinConfederation) return { action: null, reason: 'Pristup konfederaciji nije uključen.' };
  if (pendingJoin) return { action: null, reason: 'Zahtjev za pristup već čeka odgovor.' };
  // Suverena drzava ne trazi pristup konfederaciji druge nacije samo zbog dobrog odnosa (REQ-SW-720): ista nacija,
  // zastita u ratu ili idealni uslovi. Bez izgleda za 2/3 glasova clanica zahtjev se ne salje (REQ-SW-733).
  // Ustanici na teritoriji konfederacije ne traze opsti prag odnosa (REQ-SW-797).
  const friendly = candidates.filter((entry) => entry.tally?.uprising || entry.relation >= params.joinRelation);
  const eligible = friendly.filter((entry) => entry.tally?.uprising || entry.sameNation !== false || atWar
    || allowsForeignNation({ relation: entry.relation, threshold: params.joinRelation, allFriendly: entry.tally?.allFriendly }));
  const best = eligible.filter((entry) => !entry.tally || entry.tally.canPass).sort((left, right) => right.relation - left.relation)[0];
  if (!best) {
    const blocked = eligible[0];
    if (blocked) return { action: null, reason: `${blocked.name}: prijem nema 2/3 podrške (${describeJoinVotes(blocked.tally)}).` };
    return {
      action: null,
      reason: friendly.length
        ? 'Konfederacija sa dobrim odnosom je druge nacije: država ostaje suverena dok nije u ratu ili dok sve članice nisu prijatelji.'
        : `Nijedna konfederacija nema odnos bar ${params.joinRelation}.`
    };
  }
  return { action: 'join', target: best, reason: `${best.name}: zahtjev za pristup (odnos ${Math.round(best.relation)}, doprinos ${params.contributionPercent}%)` };
}

export {
  decideAllianceCall,
  decideConfederationJoin,
  decideCreditOffer,
  decideCreditRequest,
  decideIndependenceResponse,
  planConfederation
};
