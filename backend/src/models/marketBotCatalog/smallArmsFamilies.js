const smallArmsFamilies = [
  {
    key: 'rifle_m48', operators: ['Jugoslavija', 'Srbija', 'BiH'], serviceUntil: 1990,
    profile: { attack: -0.05, defense: -0.03, health: 0.02 },
    variants: [{ name: 'M48 Mauzer', year: 1950 }, { name: 'M48A Mauzer', year: 1956 }]
  },
  {
    key: 'rifle_m59', operators: ['Jugoslavija', 'Srbija', 'Hrvatska', 'BiH', 'Slovenija'], serviceUntil: 2005,
    profile: { attack: -0.03, defense: -0.02, health: 0.03 },
    variants: [{ name: 'M59 PAP', year: 1959 }, { name: 'M59/66 PAP', year: 1967 }]
  },
  {
    key: 'rifle_m70', operators: ['Jugoslavija', 'Srbija', 'Hrvatska', 'BiH', 'Slovenija'], serviceUntil: null,
    profile: { attack: 0.01, defense: 0, health: 0.03 },
    variants: [
      { name: 'M70 Kalasnjikov', year: 1970 }, { name: 'M70AB2', year: 1974 },
      { name: 'M70B1', year: 1978 }, { name: 'M21', year: 2004 }
    ]
  },
  {
    key: 'rifle_ak', operators: ['Albanija', 'Bugarska', 'Rumunija'], serviceUntil: null,
    profile: { attack: 0, defense: 0, health: 0.04 },
    variants: [
      { name: 'AK-47', year: 1950 }, { name: 'AKM', year: 1959 },
      { name: 'AK-74', year: 1974 }, { name: 'AK-74M', year: 1991 }
    ]
  },
  {
    key: 'rifle_m16', operators: ['Grcka', 'Turska'], serviceUntil: null,
    profile: { attack: 0.02, defense: 0.01, health: -0.01 },
    variants: [
      { name: 'M16', year: 1964 }, { name: 'M16A1', year: 1967 },
      { name: 'M16A2', year: 1983 }, { name: 'M4', year: 1994 }
    ]
  },
  {
    key: 'rifle_g3', operators: ['Grcka', 'Turska'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0, health: 0 },
    variants: [{ name: 'G3', year: 1959 }, { name: 'G3A3', year: 1964 }, { name: 'G3A4', year: 1966 }]
  },
  {
    key: 'rifle_fal', operators: ['Grcka'], serviceUntil: 2000,
    profile: { attack: 0.02, defense: -0.01, health: 0 },
    variants: [{ name: 'FN FAL', year: 1954 }, { name: 'FN FAL 50.00', year: 1962 }]
  },
  {
    key: 'rifle_hk', operators: ['Hrvatska', 'Slovenija', 'Turska'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.02, health: 0 },
    variants: [{ name: 'HK33', year: 1968 }, { name: 'G36', year: 1997 }, { name: 'HK416', year: 2005 }]
  },
  {
    key: 'rifle_vhs', operators: ['Hrvatska'], serviceUntil: null,
    profile: { attack: 0.02, defense: 0.02, health: 0.01 },
    variants: [{ name: 'VHS', year: 2008 }, { name: 'VHS-2', year: 2013 }]
  }
];

export { smallArmsFamilies };
