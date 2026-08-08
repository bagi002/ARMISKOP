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
  },
  {
    key: 'british_towed', profile: { attack: 0.04, defense: -0.05, health: -0.02 },
    variants: [
      { name: 'QF 25 funti', year: 1940 }, { name: 'L118 laki top', year: 1976 },
      { name: 'AS-90 Braunica', year: 1993 }, { name: 'AS-90 Braunica Mk 2', year: 2020 }
    ]
  },
  {
    key: 'chinese_sph', profile: { attack: 0.06, defense: 0, health: 0.02 },
    variants: [
      { name: 'Tip 59-1 top 130 mm', year: 1959 }, { name: 'Tip 83 haubica', year: 1984 },
      { name: 'PLZ-05 haubica', year: 2008 }, { name: 'PCL-181 haubica', year: 2019 }
    ]
  },
  {
    key: 'mortar_systems', profile: { attack: 0.05, defense: -0.05, health: -0.05 },
    variants: [
      { name: 'M2 minobacac 107 mm', year: 1942 }, { name: 'M-75 minobacac 120 mm', year: 1975 },
      { name: '2S9 Nona-S', year: 1981 }, { name: 'NEMO 120 mm', year: 2006 }
    ]
  },
  {
    key: 'yugo_artillery', profile: { attack: 0.06, defense: -0.02, health: 0.01 },
    variants: [
      { name: 'M-56 haubica 105 mm', year: 1956 }, { name: 'M-77 Oganj', year: 1977 },
      { name: 'M-87 Orkan', year: 1990 }, { name: 'Nora B-52', year: 2005 }
    ]
  },
  {
    key: 'coastal_guns', profile: { attack: 0.08, defense: -0.03, health: 0.01 },
    variants: [
      { name: 'Obalski top 152 mm', year: 1948 }, { name: 'S-2 Sopka', year: 1958 },
      { name: '4K51 Rubez', year: 1978 }, { name: '3K60 Bal-E', year: 2008 }
    ]
  },
];

export { artilleryFamilies };
