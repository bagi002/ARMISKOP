// Stvarne oznake pusaka po stilu, od starijih ka novijim (REQ-SW-321).
// Unos je korijen porodice ili { root, versions } sa stvarnim redoslijedom verzija.
const SMALL_ARMS_NAMES = Object.freeze({
  eastern: [
    { root: 'M48', versions: ['M48', 'M48A', 'M48B'] },
    { root: 'SKS', versions: ['SKS', 'M59', 'M59/66'] },
    { root: 'AK-47', versions: ['AK-47', 'AKM', 'AKMS'] },
    { root: 'M70', versions: ['M70', 'M70A', 'M70AB2', 'M70B1'] },
    { root: 'AK-74', versions: ['AK-74', 'AKS-74', 'AK-74M'] },
    { root: 'M21', versions: ['M21', 'M21A', 'M21S'] },
    { root: 'AK-12', versions: ['AK-12', 'AK-15'] }
  ],
  western: [
    { root: 'M1 Garand', versions: ['M1 Garand'] },
    { root: 'M14', versions: ['M14', 'M14E2'] },
    { root: 'M16', versions: ['M16', 'M16A1', 'M16A2', 'M16A4'] },
    { root: 'M4', versions: ['M4', 'M4A1'] },
    { root: 'SCAR', versions: ['SCAR-L', 'SCAR-H'] },
    { root: 'XM7', versions: ['XM7'] }
  ],
  european: [
    { root: 'FAL', versions: ['FAL', 'FAL 50.00', 'FAL 50.63'] },
    { root: 'G3', versions: ['G3', 'G3A3', 'G3A4'] },
    { root: 'HK33', versions: ['HK33', 'HK33E'] },
    { root: 'AUG', versions: ['AUG', 'AUG A1', 'AUG A3'] },
    { root: 'G36', versions: ['G36', 'G36K', 'G36A2'] },
    { root: 'HK416', versions: ['HK416', 'HK416A5'] },
    { root: 'VHS', versions: ['VHS', 'VHS-2'] }
  ]
});

export { SMALL_ARMS_NAMES };
