const MIGRATION_ID = '2026-08-16_weapon-health-x2_battle-12-reset_v1';

const TARGET = Object.freeze({
  simulationId: 9,
  warId: 17,
  battleId: 12,
  gainingStateId: 49,
  losingStateId: 50,
  transferredTerritory: 12877,
  expectedGainingTerritory: 101223,
  expectedLosingTerritory: 43694,
  expectedRoundCount: 1,
  expectedCasualtyCount: 27,
  expectedEngagementCount: 9,
  expectedSnapshotCount: 58
});

function stack(snapshotId, stackId, marketWeaponId, price, purchaseYear, modernizationLevel, createdAt) {
  return Object.freeze({
    snapshotId,
    stackId,
    marketWeaponId,
    price,
    purchaseYear,
    modernizationLevel,
    createdAt
  });
}

// Borbene vrednosti, kolicina, vojska i jedinica citaju se iz trajnog snapshot-a
// bitke. Ova mapa vraca samo identitet i kupovne metapodatke koji nisu deo tog
// snapshot-a; izvedeni su iz susednih zapisa iste kupovne serije ili izvornog
// market artikla.
const RESTORED_STACKS = Object.freeze([
  stack(82, 2015, 190, 2735.1899065, 1964, 1, '2026-08-13 19:47:16'),
  stack(83, 2486, 203, 4756.89937144, 1970, 0, '2026-08-15 13:03:47'),
  stack(84, 2630, 205, 4835.67546016, 1973, 0, '2026-08-15 13:58:12'),
  stack(85, 2843, 214, 6169, 1969, 3, '2026-08-15 17:46:00'),
  stack(86, 2779, 219, 5457.37117148, 1972, 3, '2026-08-15 14:36:59'),
  stack(87, 2789, 222, 2479.31190029, 1976, 0, '2026-08-15 14:37:43'),
  stack(88, 1566, 174, 1398.12934524, 1958, 2, '2026-08-13 16:41:27'),
  stack(89, 2146, 174, 2632.88541501, 1952, 3, '2026-08-14 16:39:15'),
  stack(90, 1893, 180, 3234.075, 1953, 2, '2026-08-13 19:21:16'),
  stack(91, 2152, 180, 2575.08535238, 1955, 3, '2026-08-14 16:39:29'),
  stack(92, 2553, 180, 1402.49849944, 1961, 3, '2026-08-15 13:14:43'),
  stack(93, 2188, 183, 2357.55, 1954, 3, '2026-08-14 16:42:45'),
  stack(94, 2287, 184, 1794.33523033, 1962, 1, '2026-08-14 17:08:16'),
  stack(95, 2547, 184, 1541.45651779, 1963, 3, '2026-08-15 13:14:36'),
  stack(96, 2571, 187, 4048.52175, 1957, 3, '2026-08-15 13:15:47'),
  stack(97, 2572, 187, 3658.60008041, 1958, 3, '2026-08-15 13:15:47'),
  stack(98, 2565, 190, 4896.45, 1958, 3, '2026-08-15 13:15:35'),
  stack(99, 2559, 196, 8903.7, 1961, 0, '2026-08-15 13:15:21'),
  stack(100, 2496, 206, 2912.984, 1970, 0, '2026-08-15 13:05:05'),
  stack(101, 2812, 222, 2479.31190029, 1976, 0, '2026-08-15 14:40:30'),
  stack(102, 2811, 228, 6253.10286, 1976, 0, '2026-08-15 14:40:30'),
  stack(103, 2885, 197, 473.40360295, 1977, 0, '2026-08-15 20:58:20'),
  stack(104, 2884, 205, 2490.53210992, 1977, 0, '2026-08-15 20:58:15'),
  stack(105, 2886, 209, 1218.63575501, 1977, 0, '2026-08-15 20:58:25')
]);

export { MIGRATION_ID, RESTORED_STACKS, TARGET };
