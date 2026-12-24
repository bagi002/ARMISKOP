const artilleryFamilies = [
  {
    key: 'art_m101', operators: ['Grčka', 'Hrvatska', 'Turska', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: -0.02, defense: -0.06, health: -0.04 },
    variants: [{ name: 'M101A1 haubica 105 mm', year: 1950 }]
  },
  {
    key: 'art_m56', operators: ['BiH', 'Hrvatska', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: -0.01, defense: -0.06, health: -0.03 },
    variants: [{ name: 'M-56 haubica 105 mm', year: 1956 }, { name: 'M-56A1 haubica 105 mm', year: 1970 }]
  },
  {
    key: 'art_m114', operators: ['Grčka', 'Hrvatska', 'Turska', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0, defense: -0.05, health: -0.02 },
    variants: [{ name: 'M114 haubica 155 mm', year: 1953 }, { name: 'M114A1 haubica 155 mm', year: 1964 }]
  },
  {
    key: 'art_m46', operators: ['Albanija', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Turska', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.03, defense: -0.05, health: -0.01 },
    variants: [{ name: 'M-46 top 130 mm', year: 1954 }, { name: 'M-46S top 130 mm', year: 1985 }]
  },
  {
    key: 'art_d20', operators: ['Albanija', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.02, defense: -0.05, health: -0.01 },
    variants: [{ name: 'D-20 haubica 152 mm', year: 1956 }, { name: 'M84 NORA-A 152 mm', year: 1984 }]
  },
  {
    key: 'art_d30', operators: ['Albanija', 'BiH', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0.01, defense: -0.05, health: -0.02 },
    variants: [{ name: 'D-30 haubica 122 mm', year: 1963 }, { name: 'D-30A haubica 122 mm', year: 1978 }]
  },
  {
    key: 'art_2s1', operators: ['BiH', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0, health: 0.03 },
    variants: [{ name: '2S1 Gvozdika', year: 1972 }, { name: '2S1M Gvozdika', year: 2003 }]
  },
  {
    key: 'art_m109', operators: ['Grčka', 'Hrvatska', 'Turska'], serviceUntil: null,
    profile: { attack: 0.05, defense: 0.01, health: 0.04 },
    variants: [
      { name: 'M109A1', year: 1973 }, { name: 'M109A3GEA2', year: 1992 },
      { name: 'M109A5Oe', year: 2010 }
    ]
  },
  {
    key: 'art_plamen', operators: ['BiH', 'Hrvatska', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.05, defense: -0.06, health: -0.04 },
    variants: [{ name: 'M-63 Plamen', year: 1963 }, { name: 'M-94 Plamen-S', year: 1994 }]
  },
  {
    key: 'art_grad', operators: ['Albanija', 'BiH', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija'], serviceUntil: null,
    profile: { attack: 0.07, defense: -0.06, health: -0.03 },
    variants: [{ name: 'BM-21 Grad', year: 1964 }, { name: 'APR-40', year: 1978 }, { name: 'LAROM', year: 2002 }]
  },
  {
    key: 'art_oganj', operators: ['BiH', 'Hrvatska', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.07, defense: -0.05, health: -0.02 },
    variants: [{ name: 'M-77 Oganj', year: 1977 }, { name: 'M-17 Oganj digitalizovani', year: 2020 }]
  },
  {
    key: 'art_orkan', operators: ['BiH', 'Hrvatska', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.09, defense: -0.06, health: -0.01 },
    variants: [{ name: 'M-87 Orkan', year: 1987 }, { name: 'Orkan II', year: 2000 }]
  },
  {
    key: 'art_pzh2000', operators: ['Grčka', 'Hrvatska'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.04, health: 0.04 },
    variants: [{ name: 'PzH 2000', year: 2003 }, { name: 'PzH 2000HR', year: 2015 }]
  },
  {
    key: 'art_nora', operators: ['Srbija'], serviceUntil: null,
    profile: { attack: 0.08, defense: 0, health: 0.03 },
    variants: [
      { name: 'NORA B-52 K0', year: 2005 }, { name: 'NORA B-52 K1', year: 2011 },
      { name: 'NORA B-52 M21', year: 2021 }
    ]
  },
  {
    key: 'art_atrom_atmos', operators: ['Rumunija'], serviceUntil: null,
    profile: { attack: 0.08, defense: -0.02, health: 0.01 },
    variants: [{ name: 'ATROM 155 mm', year: 2003 }, { name: 'ATMOS 2000 155 mm', year: 2026 }]
  },
  {
    key: 'art_himars', operators: ['Hrvatska', 'Rumunija'], serviceUntil: null,
    profile: { attack: 0.1, defense: -0.05, health: -0.01 },
    variants: [{ name: 'M142 HIMARS', year: 2021 }]
  },
  {
    key: 'art_caesar', operators: ['Hrvatska'], serviceUntil: null,
    profile: { attack: 0.09, defense: -0.03, health: 0 },
    variants: [{ name: 'CAESAR Mk II Hrvatska', year: 2029 }]
  },
  {
    key: 'art_m270', operators: ['Grčka', 'Turska'], serviceUntil: null,
    profile: { attack: 0.09, defense: -0.04, health: 0 },
    variants: [{ name: 'M270 MLRS', year: 1995 }, { name: 'M270A1 MLRS', year: 2002 }]
  }
];

export { artilleryFamilies };
