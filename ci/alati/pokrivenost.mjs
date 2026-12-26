const percent = (value) => `${value.toFixed(1)}%`;

// Sažetak pokrivenosti po cjelinama igre, umjesto reda za svaki od hiljada fajlova.
export default async function* reportCoverage(source) {
  for await (const { type, data } of source) {
    if (type !== 'test:coverage') continue;
    const areas = new Map();
    for (const file of data.summary.files) {
      const area = /\/(backend\/src|shared|frontend\/src)\//.exec(file.path)?.[1];
      if (!area) continue;
      const sum = areas.get(area) ?? { total: 0, covered: 0 };
      sum.total += file.totalLineCount;
      sum.covered += file.coveredLineCount;
      areas.set(area, sum);
    }
    for (const [area, { total, covered }] of [...areas].sort()) yield `${area}: ${percent((covered / total) * 100)} linija (${covered}/${total})\n`;
  }
}
