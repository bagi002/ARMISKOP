const artilleryFamilies = [
  {
    key: 'us_towed', profile: { attack: 0.03, defense: -0.06, health: -0.03 },
    variants: [
      { name: 'M114 haubica 155 mm', year: 1942 }, { name: 'M114A1 haubica', year: 1953 },
      { name: 'M198 haubica', year: 1979 }, { name: 'M777A2 haubica', year: 2005 }
    ]
  },
  {
    key: 'm109', profile: { attack: 0.04, defense: 0.01, health: 0.03 },
    variants: [
      { name: 'M109 samohodna haubica', year: 1963 }, { name: 'M109A3', year: 1979 },
      { name: 'M109A6 Paladin', year: 1994 }, { name: 'M109A7 Paladin', year: 2015 }
    ]
  },
  {
    key: 'soviet_rocket', profile: { attack: 0.09, defense: -0.07, health: -0.04 },
    variants: [
      { name: 'BM-13 Kacusa', year: 1941 }, { name: 'BM-21 Grad', year: 1963 },
      { name: 'BM-27 Uragan', year: 1975 }, { name: 'BM-30 Smerc', year: 1989 }
    ]
  },
  {
    key: 'soviet_sph', profile: { attack: 0.05, defense: 0.01, health: 0.02 },
    variants: [
      { name: '2S1 Gvozdika', year: 1972 }, { name: '2S3 Akacija', year: 1973 },
      { name: '2S19 Msta-S', year: 1989 }, { name: '2S35 Koalicija-SV', year: 2024 }
    ]
  },
  {
    key: 'german_sph', profile: { attack: 0.06, defense: 0.03, health: 0.02 },
    variants: [
      { name: 'M44 samohodna haubica', year: 1954 }, { name: 'SP70', year: 1985 },
      { name: 'PzH 2000', year: 1998 }, { name: 'RCH 155', year: 2025 }
    ]
  },
  {
    key: 'k9_thunder', profile: { attack: 0.05, defense: 0.03, health: 0.04 },
    variants: [
      { name: 'K9 Grom', year: 1999 }, { name: 'K9A1 Grom', year: 2018 },
      { name: 'K9A2 Grom', year: 2027 }, { name: 'K9A3 Grom', year: 2035 }
    ]
  },
  {
    key: 'caesar', profile: { attack: 0.07, defense: -0.04, health: -0.01 },
    variants: [
      { name: 'CAESAR 6x6 Mk I', year: 2008 }, { name: 'CAESAR 8x8', year: 2017 },
      { name: 'CAESAR NG Mk II', year: 2026 }, { name: 'CAESAR NG Mk III', year: 2032 }
    ]
  },
  {
    key: 'archer', profile: { attack: 0.06, defense: -0.03, health: 0 },
    variants: [
      { name: 'FH77A', year: 1978 }, { name: 'FH77B', year: 1984 },
      { name: 'Strelac FH77BW L52', year: 2013 }, { name: 'Strelac 8x8', year: 2025 }
    ]
  },
  {
    key: 'himars', profile: { attack: 0.1, defense: -0.06, health: -0.02 },
    variants: [
      { name: 'M270 MLRS', year: 1983 }, { name: 'M270A1 MLRS', year: 2002 },
      { name: 'M142 HIMARS', year: 2010 }, { name: 'HIMARS ER', year: 2027 }
    ]
  },
  {
    key: 'dana', profile: { attack: 0.04, defense: 0, health: 0.03 },
    variants: [
      { name: 'ShKH vz. 77 DANA', year: 1981 }, { name: 'DANA M2', year: 1998 },
      { name: 'Zuzana 2', year: 2009 }, { name: 'DITA 155', year: 2023 }
    ]
  }
];

export { artilleryFamilies };
