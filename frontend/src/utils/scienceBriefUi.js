import { describePlateau } from './scienceUi.js';

// Kratak pregled grana za ekran Vlada (REQ-SW-1750). Granu bira premijer tamo gdje vlada vodi, inače igrač na Nauci.
function summarizeScienceBranches({ branches = [], centers = [] }) {
  const led = centers.filter((center) => center.isGovernmentLed).length;
  let chooser = 'Granu centra biraš ti, na ekranu Nauka.';
  if (led === centers.length && led > 0) chooser = 'Granu svakog centra bira premijer.';
  else if (led > 0) chooser = `Premijer bira granu za ${led} od ${centers.length} centara, za ostale ti.`;
  const rows = branches.map((branch) => {
    const count = centers.filter((center) => center.branch === branch.key).length;
    const plateau = describePlateau(branch);
    return {
      key: branch.key,
      label: branch.label,
      level: branch.level,
      centers: count,
      warnings: [...(branch.isHeld ? [] : ['Nivo će pasti: istraživači ne nadoknađuju zastarijevanje.']), ...(plateau ? [plateau] : [])]
    };
  }).filter((row) => row.centers > 0 || row.level > 0);
  return { chooser, rows };
}

export { summarizeScienceBranches };
