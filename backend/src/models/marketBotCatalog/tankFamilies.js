const tankFamilies = [
  {
    key: 'tank_t34', operators: ['Albanija', 'Bugarska', 'Rumunija', 'Jugoslavija'], serviceUntil: 1996,
    profile: { attack: -0.05, defense: -0.03, health: 0.01 },
    variants: [{ name: 'T-34-85', year: 1950 }, { name: 'T-34B', year: 1961 }]
  },
  {
    key: 'tank_sherman', operators: ['Grcka', 'Turska', 'Jugoslavija'], serviceUntil: 1973,
    profile: { attack: -0.04, defense: -0.03, health: 0 },
    variants: [{ name: 'M4A3E4 Serman', year: 1951 }, { name: 'M4A3E8 Serman', year: 1953 }]
  },
  {
    key: 'tank_m47', operators: ['Grcka', 'Hrvatska', 'Slovenija', 'Turska', 'Jugoslavija'], serviceUntil: 2002,
    profile: { attack: -0.01, defense: 0, health: 0.02 },
    variants: [{ name: 'M47 Paton', year: 1953 }]
  },
  {
    key: 'tank_m48', operators: ['Grcka', 'Turska'], serviceUntil: null,
    profile: { attack: 0, defense: 0.02, health: 0.03 },
    variants: [
      { name: 'M48A1 Paton', year: 1957 }, { name: 'M48A2C Paton', year: 1964 },
      { name: 'M48A5T1 Paton', year: 1982 }, { name: 'M48A5T2 Paton', year: 1987 }
    ]
  },
  {
    key: 'tank_t54_t55', operators: ['Albanija', 'BiH', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Slovenija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.01, defense: 0.01, health: 0.03 },
    variants: [
      { name: 'T-54A', year: 1957 }, { name: 'T-55', year: 1961 },
      { name: 'T-55A', year: 1965 }, { name: 'T-55AM2', year: 1985 }
    ]
  },
  {
    key: 'tank_type59', operators: ['Albanija'], serviceUntil: 2005,
    profile: { attack: 0, defense: 0, health: 0.02 },
    variants: [
      { name: 'Tip 59', year: 1965 }, { name: 'Tip 59-I', year: 1970 },
      { name: 'Tip 59D', year: 1995 }
    ]
  },
  {
    key: 'tank_m60', operators: ['Grcka', 'Turska'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.04, health: 0.05 },
    variants: [
      { name: 'M60A1', year: 1974 }, { name: 'M60A3 TTS', year: 1982 },
      { name: 'M60T Sabra', year: 2007 }, { name: 'M60TM Firat', year: 2020 }
    ]
  },
  {
    key: 'tank_t72', operators: ['Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.05, defense: 0.02, health: 0.02 },
    variants: [
      { name: 'T-72M', year: 1978 }, { name: 'T-72M1', year: 1982 },
      { name: 'T-72MS Beli orao', year: 2020 }
    ]
  },
  {
    key: 'tank_m84', operators: ['BiH', 'Hrvatska', 'Srbija', 'Slovenija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.06, defense: 0.03, health: 0.04 },
    variants: [
      { name: 'M-84', year: 1984 }, { name: 'M-84A', year: 1988 },
      { name: 'M-84AS1', year: 2017 }, { name: 'M-84AS2', year: 2023 }
    ]
  },
  {
    key: 'tank_tr85', operators: ['Rumunija'], serviceUntil: null,
    profile: { attack: 0.04, defense: 0.03, health: 0.04 },
    variants: [
      { name: 'TR-77-580', year: 1979 }, { name: 'TR-85', year: 1986 },
      { name: 'TR-85M1 Bizonul', year: 1999 }
    ]
  },
  {
    key: 'tank_leopard1', operators: ['Grcka', 'Turska'], serviceUntil: null,
    profile: { attack: 0.04, defense: 0.02, health: 0.02 },
    variants: [
      { name: 'Leopard 1A3GR', year: 1983 }, { name: 'Leopard 1A4GR', year: 1984 },
      { name: 'Leopard 1A5GR', year: 1998 }
    ]
  },
  {
    key: 'tank_leopard2', operators: ['Grcka', 'Hrvatska', 'Turska'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.07, health: 0.06 },
    variants: [
      { name: 'Leopard 2A4', year: 2005 }, { name: 'Leopard 2A6HEL', year: 2006 },
      { name: 'Leopard 2A8 Hrvatska', year: 2028 }
    ]
  },
  {
    key: 'tank_abrams', operators: ['Rumunija'], serviceUntil: null,
    profile: { attack: 0.08, defense: 0.08, health: 0.08 },
    variants: [{ name: 'M1A2 Abrams SEP v3 Rumunija', year: 2027 }]
  },
  {
    key: 'tank_m55s', operators: ['Slovenija'], serviceUntil: 2022,
    profile: { attack: 0.04, defense: 0.03, health: 0.03 },
    variants: [{ name: 'M-55S1', year: 1997 }, { name: 'M-55S', year: 1999 }]
  },
  {
    key: 'tank_amx30', operators: ['Grcka'], serviceUntil: 1992,
    profile: { attack: 0.03, defense: 0, health: 0.01 },
    variants: [{ name: 'AMX-30', year: 1971 }, { name: 'AMX-30B2', year: 1982 }]
  },
  {
    key: 'tank_pt76', operators: ['Albanija', 'Jugoslavija'], serviceUntil: 2000,
    profile: { attack: -0.01, defense: -0.05, health: -0.03 },
    variants: [{ name: 'PT-76', year: 1955 }, { name: 'PT-76B', year: 1959 }]
  }
];

export { tankFamilies };
