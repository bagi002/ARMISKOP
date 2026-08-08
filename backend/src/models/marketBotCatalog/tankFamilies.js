const tankFamilies = [
  {
    key: 'soviet_medium', profile: { attack: 0.01, defense: 0, health: 0.03 },
    variants: [
      { name: 'T-34/76', year: 1940 }, { name: 'T-34/85', year: 1944 },
      { name: 'T-44', year: 1945 }, { name: 'T-54', year: 1947 }
    ]
  },
  {
    key: 'patton', profile: { attack: 0.02, defense: 0.03, health: 0.04 },
    variants: [
      { name: 'M46 Paton', year: 1950 }, { name: 'M47 Paton', year: 1951 },
      { name: 'M48A3 Paton', year: 1959 }, { name: 'M60A3 Paton', year: 1978 }
    ]
  },
  {
    key: 'centurion', profile: { attack: 0.01, defense: 0.05, health: 0.04 },
    variants: [
      { name: 'Kenturion Mk 3', year: 1948 }, { name: 'Kenturion Mk 5', year: 1955 },
      { name: 'Kenturion Mk 10', year: 1959 }, { name: 'Poglavica Mk 5', year: 1970 }
    ]
  },
  {
    key: 't72', profile: { attack: 0.05, defense: 0.02, health: 0.01 },
    variants: [
      { name: 'T-72 Ural', year: 1973 }, { name: 'T-72B', year: 1985 },
      { name: 'T-90A', year: 2004 }, { name: 'T-90M Proboj', year: 2020 }
    ]
  },
  {
    key: 'leopard', profile: { attack: 0.04, defense: 0.04, health: 0.02 },
    variants: [
      { name: 'Leopard 1A1', year: 1965 }, { name: 'Leopard 2A4', year: 1985 },
      { name: 'Leopard 2A6', year: 2001 }, { name: 'Leopard 2A7V', year: 2021 }
    ]
  },
  {
    key: 'abrams', profile: { attack: 0.04, defense: 0.06, health: 0.06 },
    variants: [
      { name: 'M1 Abrams', year: 1980 }, { name: 'M1A1 Abrams', year: 1985 },
      { name: 'M1A2 Abrams SEP v2', year: 2007 }, { name: 'M1A2 Abrams SEP v3', year: 2019 },
      { name: 'M1E3 Abrams', year: 2030 }
    ]
  },
  {
    key: 'challenger', profile: { attack: 0.02, defense: 0.07, health: 0.06 },
    variants: [
      { name: 'Poglavica Mk 11', year: 1979 }, { name: 'Celendzer 1 Mk 3', year: 1988 },
      { name: 'Celendzer 2 TES', year: 2008 }, { name: 'Celendzer 3', year: 2027 }
    ]
  },
  {
    key: 'merkava', profile: { attack: 0.02, defense: 0.06, health: 0.08 },
    variants: [
      { name: 'Merkava Mk 1', year: 1979 }, { name: 'Merkava Mk 2', year: 1983 },
      { name: 'Merkava Mk 3 Baz', year: 1995 }, { name: 'Merkava Mk 4 Barak', year: 2023 }
    ]
  },
  {
    key: 'leclerc', profile: { attack: 0.05, defense: 0.04, health: 0.01 },
    variants: [
      { name: 'AMX-30B2', year: 1982 }, { name: 'Lekler serija 1', year: 1992 },
      { name: 'Lekler serija 2', year: 1997 }, { name: 'Lekler XLR', year: 2024 }
    ]
  },
  {
    key: 'korean_mbt', profile: { attack: 0.05, defense: 0.04, health: 0.03 },
    variants: [
      { name: 'Tip 88 K1', year: 1987 }, { name: 'K1A1', year: 2001 },
      { name: 'K2 Crni panter', year: 2014 }, { name: 'K2PL Crni panter', year: 2028 }
    ]
  },
  {
    key: 'sherman', profile: { attack: -0.01, defense: 0.01, health: 0.02 },
    variants: [
      { name: 'M4A1 Serman', year: 1942 }, { name: 'M4A3E8 Serman', year: 1945 },
      { name: 'M4A3E8 Fjuri', year: 1951 }, { name: 'Super Serman M-51', year: 1962 }
    ]
  },
  {
    key: 'amx_light', profile: { attack: 0.03, defense: -0.03, health: -0.02 },
    variants: [
      { name: 'AMX-13/75', year: 1953 }, { name: 'AMX-13/90', year: 1966 },
      { name: 'AMX-10RC', year: 1981 }, { name: 'Jaguar EBRC', year: 2020 }
    ]
  },
  {
    key: 'type_japanese', profile: { attack: 0.04, defense: 0.02, health: 0.02 },
    variants: [
      { name: 'Tip 61', year: 1961 }, { name: 'Tip 74', year: 1975 },
      { name: 'Tip 90', year: 1990 }, { name: 'Tip 10', year: 2012 }
    ]
  },
  {
    key: 'ariete', profile: { attack: 0.03, defense: 0.03, health: 0.01 },
    variants: [
      { name: 'M47 Leone', year: 1957 }, { name: 'OF-40', year: 1981 },
      { name: 'C1 Arijete', year: 1995 }, { name: 'C2 Arijete', year: 2026 }
    ]
  },
  {
    key: 'pt91', profile: { attack: 0.03, defense: 0.02, health: 0.02 },
    variants: [
      { name: 'T-55A', year: 1958 }, { name: 'T-72M1', year: 1982 },
      { name: 'PT-91 Tvrdi', year: 1995 }, { name: 'PT-17 Tvrdi', year: 2022 }
    ]
  },
];

export { tankFamilies };
