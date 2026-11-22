// Prikaz stava clanice KF (REQ-SW-673): powerBias, zelja za nezavisnoscu, snaga i rezim KF.
// Pragovi zona isti su kao u shared/confederation/memberStancePolicy (lojalna <=15, separatisticka >=70).
const LOYAL_MAX = 15;
const SEPARATIST_MIN = 70;

function clamp(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.max(min, Math.min(max, number));
}

function formatBias(value) {
  const bias = Math.round(clamp(value, -50, 50));
  return bias > 0 ? `+${bias}` : String(bias);
}

function describeBias(value) {
  const bias = clamp(value, -50, 50);
  if (bias >= 25) return { label: 'Jaka KF', tone: 'green' };
  if (bias > 0) return { label: 'Blago ka KF', tone: 'green' };
  if (bias === 0) return { label: 'Neutralno', tone: 'neutral' };
  if (bias > -25) return { label: 'Blago ka republici', tone: 'gold' };
  return { label: 'Jaka republika', tone: 'red' };
}

function describeDesire(value) {
  const desire = clamp(value, 0, 100);
  if (desire <= LOYAL_MAX) return { label: 'Lojalna', tone: 'green' };
  if (desire >= SEPARATIST_MIN) return { label: 'Separatisticka', tone: 'red' };
  return { label: 'Otvorena', tone: 'gold' };
}

function describeStrength(value) {
  const strength = clamp(value, 0, 100);
  if (strength >= 65) return { label: 'Jaka', tone: 'gold' };
  if (strength <= 35) return { label: 'Slaba', tone: 'neutral' };
  return { label: 'Srednja', tone: 'neutral' };
}

// Sastav snage (REQ-SW-685): po faktoru odnos prema prosjecnoj clanici (1.0 = prosjek).
function describeStrengthFactors(view) {
  const factors = view?.strengthFactors ?? [];
  if (!factors.length) return '';
  const lines = factors.map((factor) => `${factor.label}: ${Number(factor.ratio).toFixed(2)}× prosjeka (${Math.round(factor.weight * 100)}%)`);
  return ['Snaga prema ostalim clanicama:', ...lines].join('\n');
}

// Rezim KF prema clanici: ustupci/partnerstvo = zeleno, cvrst stav/stroza prava = crveno.
function describeLeverageMode(mode) {
  const text = String(mode ?? 'balans');
  if (text.startsWith('ustupci') || text.startsWith('partnerstvo')) return { label: text, tone: 'green' };
  if (text.startsWith('cvrst') || text.startsWith('stroza')) return { label: text, tone: 'red' };
  return { label: text, tone: 'neutral' };
}

function signed(value) {
  const number = Math.round(Number(value) || 0);
  return number > 0 ? `+${number}` : String(number);
}

// Kratko objasnjenje sta rezim KF znaci za odluke (tooltip / opis).
function describeLeverageEffects(view) {
  if (!view) return '';
  const parts = [
    `prag prava ${signed(view.rightsThresholdShift)}`,
    `prag rata ${signed(view.warThresholdShift)}`,
    `odnos KF godisnje ${signed(view.yearlyRelationDrift)}`
  ];
  return parts.join(' · ');
}

function describeControl(view) {
  if (!view) return null;
  if (view.hasPlayer) return { label: 'Igrac', tone: 'blue', hint: 'Clanicu vodi igrac.' };
  return { label: 'AI', tone: 'ai', hint: 'Clanicu vodi AI u skladu sa svojim stavom.' };
}

// Sta stav KF znaci u praksi, za clanicu (lista recenica sa tonom za clanicu).
function describeKfAttitude(view) {
  if (!view) return [];
  const rights = Number(view.rightsThresholdShift) || 0;
  const war = Number(view.warThresholdShift) || 0;
  const drift = Number(view.yearlyRelationDrift) || 0;
  return [
    rights < 0
      ? { tone: 'green', text: `Zahtjeve za prava prihvata lakse (prag ${signed(rights)}).` }
      : rights > 0
        ? { tone: 'red', text: `Zahtjeve za prava prihvata teze (prag ${signed(rights)}).` }
        : { tone: 'neutral', text: 'Zahtjeve za prava procjenjuje po uobicajenom pragu.' },
    war < 0
      ? { tone: 'green', text: `Na proglasenje nezavisnosti sklonija je miru (prag rata ${signed(war)}).` }
      : war > 0
        ? { tone: 'red', text: `Na proglasenje nezavisnosti sklonija je ratu (prag rata ${signed(war)}).` }
        : { tone: 'neutral', text: 'Na proglasenje nezavisnosti odlucuje samo po odnosu.' },
    drift > 0
      ? { tone: 'green', text: `Odnos KF prema tebi raste ${signed(drift)} godisnje.` }
      : drift < 0
        ? { tone: 'red', text: `Odnos KF prema tebi pada ${signed(drift)} godisnje.` }
        : { tone: 'neutral', text: 'Odnos KF prema tebi se ne mijenja sam od sebe.' }
  ];
}

// Pregled svih clanica za KF: broj separatistickih, prosjecna zelja, najveci rizik.
function summarizeMembers(members) {
  const list = members ?? [];
  if (!list.length) return null;
  const separatists = list.filter((member) => Number(member.independenceDesire) >= SEPARATIST_MIN).length;
  const loyal = list.filter((member) => Number(member.independenceDesire) <= LOYAL_MAX).length;
  const avgDesire = Math.round(list.reduce((sum, member) => sum + Number(member.independenceDesire || 0), 0) / list.length);
  const riskiest = [...list].sort((left, right) => Number(right.separatism) - Number(left.separatism))[0];
  return { count: list.length, separatists, loyal, avgDesire, riskiest };
}

// Kako nastaje stav clanice: stalan (scenario) ili pomjeranje kroz odnose sa KF (REQ-SW-675).
function describeStanceOrigin(view) {
  if (view?.stanceLocked) {
    return {
      meta: 'stalan stav',
      text: 'Stav ove clanice je stalan dok je u konfederaciji: odluke KF ga ne pomjeraju, a clanica tako i igra.'
    };
  }
  return {
    meta: 'postavlja se automatski',
    text: 'Pomjera se sam: prihvacen zahtjev ili nizi doprinos vuku ka KF i smanjuju zelju za nezavisnoscu, odbijen zahtjev ili visi doprinos vuku ka republici.'
  };
}

// Polozaj markera na traci 0..100 (procenat sirine).
function biasPosition(value) {
  return ((clamp(value, -50, 50) + 50) / 100) * 100;
}

function desirePosition(value) {
  return clamp(value, 0, 100);
}

export {
  LOYAL_MAX,
  SEPARATIST_MIN,
  biasPosition,
  describeBias,
  describeControl,
  describeDesire,
  describeKfAttitude,
  describeLeverageEffects,
  describeLeverageMode,
  describeStanceOrigin,
  describeStrength,
  describeStrengthFactors,
  desirePosition,
  formatBias,
  signed,
  summarizeMembers
};
