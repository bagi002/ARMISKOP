// Saglasnost na zahtjeve drugih drzava i konfederacija (REQ-SW-439, REQ-SW-441): ciste funkcije.
import { decideIndependenceResponse } from '../confederation/index.js';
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
    return verdict(false, `iznos je vise od ${params.creditMaxPercent}% spoljne kase`);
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
  if (!needsMoney) return verdict(false, 'kase pokrivaju obaveze, kredit nije potreban');
  return verdict(true, `kamata ${interestPercent}%, kase ne pokrivaju obaveze`);
}

// Pristup konfederaciji (REQ-SW-720): dobar odnos nije dovoljan da se primi suverena drzava druge nacije.
// Prima se drzava iste nacije (titularna nacija konfederacije ili neke clanice), a druga nacija samo kao
// zastita u ratu i uz odnos bar PROTECTION_MARGIN iznad praga. sameNation undefined = stari pozivi (bez provjere).
const PROTECTION_MARGIN = 20;

function decideConfederationJoin({ relation, sameNation, applicantAtWar = false }, params) {
  if (relation < params.confederationRelation) {
    return verdict(false, `odnos ${Math.round(relation)} < ${params.confederationRelation}`);
  }
  if (sameNation === false) {
    if (applicantAtWar && relation >= params.confederationRelation + PROTECTION_MARGIN) {
      return verdict(true, `odnos ${Math.round(relation)}, zastita drzave u ratu`);
    }
    return verdict(false, `druga nacija: suverena drzava ne ulazi u nasu konfederaciju (odnos ${Math.round(relation)})`);
  }
  return verdict(true, `odnos ${Math.round(relation)}${sameNation ? ', ista nacija' : ''}`);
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
        reason: `Clanica ${membership.name} ima nisku zelju za nezavisnoscu (${stance.independenceDesire}%).`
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
        reason: `${membership.name}: odnos ${Math.round(membership.relation)} < ${leaveFloor} (zelja ${stance.independenceDesire}%), proglasenje nezavisnosti`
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
      reason: `Clanica konfederacije ${membership.name}, doprinos ${membership.contributionPercent}%, zelja nezavisnosti ${stance.independenceDesire}%.`
    };
  }
  if (!params.joinConfederation) return { action: null, reason: 'Pristup konfederaciji nije ukljucen.' };
  if (pendingJoin) return { action: null, reason: 'Zahtjev za pristup vec ceka odgovor.' };
  // Suverena drzava ne trazi pristup konfederaciji druge nacije samo zbog dobrog odnosa (REQ-SW-720):
  // ista nacija, ili zastita dok je drzava u ratu.
  const eligible = candidates.filter((entry) => entry.relation >= params.joinRelation && (entry.sameNation !== false || atWar));
  const best = eligible.sort((left, right) => right.relation - left.relation)[0];
  if (!best) {
    const blocked = candidates.some((entry) => entry.relation >= params.joinRelation);
    return {
      action: null,
      reason: blocked
        ? 'Konfederacija sa dobrim odnosom je druge nacije: drzava ostaje suverena dok nije u ratu.'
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
