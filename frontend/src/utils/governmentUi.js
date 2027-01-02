import { MINISTRIES, PERKS, describePerkAtStrength, findPerk, projectAppointment, resolvePerkStrength } from './governmentEngine';

// Prikaz vlade drzave (REQ-SW-308).
const MINISTRY_COLORS = Object.freeze({
  defense: '#b91c1c',
  education: '#7c3aed',
  industry: '#c2410c',
  infrastructure: '#0f766e',
  foreign: '#1d4ed8',
  finance: '#a16207',
  interior: '#334155'
});

const POST_ICONS = Object.freeze({
  premier: '🏛', defense: '🛡', education: '🎓', industry: '🏭', infrastructure: '🏗', foreign: '🌐', finance: '💰', interior: '⚖'
});

const PREMIER_COLOR = '#475569';

function postIcon(post) {
  return POST_ICONS[post] ?? '•';
}

function postColor(post) {
  return post === 'premier' ? PREMIER_COLOR : ministryColor(post);
}

function postShortLabel(post) {
  if (post === 'premier') return 'Premijer';
  return MINISTRIES.find((ministry) => ministry.key === post)?.short ?? post;
}

// Bonusi grupisani po ministarstvu ciji perk ih daje, redosledom ministarstava.
function groupBonusTexts(bonusTexts) {
  const ministryOf = (bonusKey) => PERKS.find((perk) => perk.effects.some((effect) => effect.bonus === bonusKey))?.ministry;
  return MINISTRIES
    .map((ministry) => ({
      key: ministry.key,
      label: ministry.short,
      items: bonusTexts.filter((bonus) => ministryOf(bonus.key) === ministry.key)
    }))
    .filter((group) => group.items.length > 0);
}

function formatStrength(strength) {
  return `${Math.round(Math.max(0, Number(strength) || 0) * 100)}%`;
}

function ministryColor(ministry) {
  return MINISTRY_COLORS[ministry] ?? '#64748b';
}

// Sta perk inzenjera konkretno daje na njegovom trenutnom nivou (pun bonus, u ministarstvu tog perka).
function perkEffectText(engineer) {
  if (!engineer?.perkKey) return '';
  return describePerkAtStrength(engineer.perkKey, resolvePerkStrength(engineer.perkLevel ?? 1));
}

function ministryShortLabel(ministry) {
  return MINISTRIES.find((entry) => entry.key === ministry)?.short ?? ministry;
}

// Posledica imenovanja koju igrac treba da vidi pre potvrde.
function appointmentWarning(candidate, post) {
  if (candidate.inMemberGovernment) {
    return `Napušta funkciju u vladi države ${candidate.governmentStateName}: ${candidate.governmentPostLabel}. To mjesto ostaje prazno.`;
  }
  if (candidate.governmentPost && candidate.governmentPost !== post) return `Napušta funkciju: ${candidate.governmentPostLabel}.`;
  if (candidate.centerName) return `Napušta ${candidate.centerName}; centar gubi istraživača.`;
  if (candidate.status === 'employed' && candidate.workplaceType === 'development') return `Napušta razvojnu kompaniju ${candidate.factoryName}; ona gubi njegov prihod.`;
  if (candidate.status === 'employed') return `Napušta fabriku ${candidate.factoryName}; fabrika gubi njegovu vještinu.`;
  return '';
}

// Isti perk u vladi se ne sabira, vazi samo jaci (REQ-SW-1482): ko ga vec daje, koliki je i sta kandidat onda mijenja.
function samePerkNotice(record, post, projection) {
  const { contribution, details } = projection;
  if (!contribution?.perkKey) return '';
  const [other] = Object.entries(details).filter(([key, entry]) => key !== post && entry.perkKey === contribution.perkKey)
    .sort((left, right) => right[1].strength - left[1].strength);
  if (!other) return '';
  const [otherPost, { strength }] = other;
  const seat = record.posts.find((entry) => entry.post === otherPost);
  const level = seat?.holder?.perkKey === contribution.perkKey ? `, ${seat.holder.perkLevel ?? 0}/10` : '';
  const effect = (value) => describePerkAtStrength(contribution.perkKey, Math.min(1, value));
  return `Perk ${findPerk(contribution.perkKey).label} već daje ${seat?.holder?.fullName ?? 'drugi član vlade'} (${postShortLabel(otherPost)}${level}): ${effect(strength)}. `
    + (contribution.strength > strength ? `Važi samo jači, pa bi ukupno bilo ${effect(contribution.strength)}.` : 'Važi samo jači, pa se od ovog kandidata taj bonus ne povećava.');
}

// Kandidati za funkciju sa procenom doprinosa (puna snaga, posle prvog poteza), najbolji prvi.
function rankCandidates(record, post) {
  const holderId = record.posts.find((entry) => entry.post === post)?.holder?.id ?? null;
  return record.candidates
    .filter((candidate) => candidate.id !== holderId)
    .map((candidate) => {
      const projection = projectAppointment(record.rawPosts, post, {
        id: candidate.id, perkKey: candidate.perkKey, perkXp: candidate.perkXp, level: candidate.level
      }, record.turnNumber);
      const contribution = projection.contribution;
      return {
        candidate,
        samePerk: samePerkNotice(record, post, projection),
        matching: Boolean(contribution?.matching) && (post === 'premier' || findPerk(candidate.perkKey)?.ministry === post),
        strength: contribution?.strength ?? 0,
        effectText: contribution?.perkKey ? describePerkAtStrength(contribution.perkKey, Math.min(1, contribution.strength)) : '',
        coordination: projection.isPremier ? projection.coordination : null
      };
    })
    .sort((left, right) => Number(right.matching) - Number(left.matching) || right.strength - left.strength);
}

export {
  appointmentWarning,
  formatStrength,
  groupBonusTexts,
  ministryColor,
  ministryShortLabel,
  perkEffectText,
  postColor,
  postIcon,
  postShortLabel,
  rankCandidates
};
