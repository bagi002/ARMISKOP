import {
  marketWeaponCategoryConstraints,
  resolvePricePerPoint,
  resolveWeaponPoints
} from './marketWeaponModel.js';

const romanValues = [
  ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]
];

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function fromRoman(value) {
  let remainder = String(value ?? '').toUpperCase();
  let result = 0;

  for (const [symbol, number] of romanValues) {
    while (remainder.startsWith(symbol)) {
      result += number;
      remainder = remainder.slice(symbol.length);
    }
  }

  return remainder ? null : result;
}

function toRoman(value) {
  let remainder = Math.max(1, Number(value));
  let result = '';

  for (const [symbol, number] of romanValues) {
    while (remainder >= number) {
      result += symbol;
      remainder -= number;
    }
  }

  return result;
}

function resolveSuccessorName(name, useCount = 0) {
  const sourceName = String(name ?? '').trim();
  const generation = Number(useCount) + 1;
  const markMatch = sourceName.match(/\bMk\s+([IVX]+)\b/i);
  const numericMarkMatch = sourceName.match(/\bMk\s+(\d+)\b/i);

  if (markMatch) {
    const markNumber = fromRoman(markMatch[1]);
    return sourceName.replace(markMatch[0], `Mk ${toRoman(markNumber + generation)}`);
  }

  if (numericMarkMatch) {
    return sourceName.replace(numericMarkMatch[0], `Mk ${Number(numericMarkMatch[1]) + generation}`);
  }

  if (/\b(?:Block|Blok)\s+\d+\b/i.test(sourceName)) {
    return sourceName.replace(/\b(Block|Blok)\s+(\d+)\b/i, (_, prefix, number) => {
      return `${prefix} ${Number(number) + generation * 10}`;
    });
  }

  if (/\bserija\s+\d+\b/i.test(sourceName)) {
    return sourceName.replace(/\b(serija)\s+(\d+)\b/i, (_, prefix, number) => {
      return `${prefix} ${Number(number) + generation}`;
    });
  }

  if (/\bv\d+\b/i.test(sourceName)) {
    return sourceName.replace(/\bv(\d+)\b/i, (_, number) => `v${Number(number) + generation}`);
  }

  if (/\bMiG[- ]\d+\b/i.test(sourceName)) {
    return sourceName.replace(/\b(MiG[- ])(\d+)\b/i, (_, prefix, number) => {
      return `${prefix}${Number(number) + generation * 2}`;
    });
  }

  const terminalLetterMatch = sourceName.match(/\b([A-Z]+-?\d+)([A-Z])\b$/);

  if (terminalLetterMatch) {
    const letterCode = terminalLetterMatch[2].charCodeAt(0) + generation;

    if (letterCode <= 90) {
      return sourceName.replace(terminalLetterMatch[0], `${terminalLetterMatch[1]}${String.fromCharCode(letterCode)}`);
    }
  }

  return `${sourceName} Mk ${toRoman(generation + 1)}`;
}

function resolveImprovedStats(template, versionIndex) {
  const constraints = marketWeaponCategoryConstraints[template.category];

  if (!constraints) {
    return null;
  }

  const growthFactor = 1 + Math.min(Number(versionIndex), 6) * 0.06;
  const stats = {
    attack: clamp(Math.round(Number(template.attack) * growthFactor), constraints.attack.min, constraints.attack.max),
    defense: clamp(Math.round(Number(template.defense) * growthFactor), constraints.defense.min, constraints.defense.max),
    health: clamp(Math.round(Number(template.health) * growthFactor), constraints.health.min, constraints.health.max)
  };
  return stats;
}

function resolvePriceFromPointsRatio(template, stats) {
  const constraints = marketWeaponCategoryConstraints[template.category];
  const sourcePoints = resolveWeaponPoints(template.attack, template.defense, template.health);
  const sourceRatio = resolvePricePerPoint(template.price, sourcePoints);
  const pricePerPoint = Number.isFinite(sourceRatio)
    ? clamp(sourceRatio, constraints.pricePerPoint.min, constraints.pricePerPoint.max)
    : constraints.pricePerPoint.target;
  const targetPrice = Math.round(resolveWeaponPoints(stats.attack, stats.defense, stats.health) * pricePerPoint);
  return clamp(targetPrice, constraints.price.min, constraints.price.max);
}

function createLearnedWeaponSuccessor(template) {
  const versionIndex = Number(template.useCount ?? 0) + 1;
  const stats = resolveImprovedStats(template, versionIndex);

  return {
    name: resolveSuccessorName(template.name, template.useCount),
    category: template.category,
    ...stats,
    price: resolvePriceFromPointsRatio(template, stats),
    soldCopies: 0,
    listingSource: 'ai_bot_learned',
    familyKey: `learned:${template.id}`,
    versionIndex,
    learnedTemplateId: template.id
  };
}

export {
  createLearnedWeaponSuccessor,
  resolveImprovedStats,
  resolvePriceFromPointsRatio,
  resolveSuccessorName
};
