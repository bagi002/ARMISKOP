const armoredVehicleFamilies = [
  {
    key: 'afv_btr40', operators: ['Albanija', 'Bugarska', 'Rumunija', 'Jugoslavija'], serviceUntil: 1985,
    profile: { attack: -0.05, defense: -0.03, health: -0.01 },
    variants: [{ name: 'BTR-40', year: 1950 }, { name: 'BTR-40A', year: 1951 }, { name: 'BTR-40B', year: 1956 }]
  },
  {
    key: 'afv_btr152', operators: ['Albanija', 'Bugarska', 'Rumunija', 'Jugoslavija'], serviceUntil: 1985,
    profile: { attack: -0.04, defense: -0.02, health: 0 },
    variants: [{ name: 'BTR-152V', year: 1955 }, { name: 'BTR-152V1', year: 1956 }, { name: 'BTR-152K', year: 1959 }]
  },
  {
    key: 'afv_btr50', operators: ['Albanija', 'Bugarska', 'Rumunija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: -0.03, defense: 0, health: 0.03 },
    variants: [{ name: 'BTR-50P', year: 1954 }, { name: 'BTR-50PK', year: 1958 }, { name: 'BTR-50PU', year: 1961 }]
  },
  {
    key: 'afv_brimob', operators: ['Jugoslavija'], serviceUntil: 1985,
    profile: { attack: -0.03, defense: -0.02, health: 0 },
    variants: [{ name: 'BRDM-1', year: 1959 }, { name: 'BRDM-2', year: 1966 }]
  },
  {
    key: 'afv_btr60_80', operators: ['Bugarska', 'Rumunija', 'Srbija'], serviceUntil: null,
    profile: { attack: 0, defense: 0.01, health: 0.02 },
    variants: [
      { name: 'BTR-60PB', year: 1967 }, { name: 'TAB-71', year: 1970 },
      { name: 'BTR-80', year: 1986 }, { name: 'BTR-82A', year: 2013 }
    ]
  },
  {
    key: 'afv_m113', operators: ['BiH', 'Grčka', 'Hrvatska', 'Sjeverna Makedonija', 'Turska'], serviceUntil: null,
    profile: { attack: -0.03, defense: 0.02, health: 0.04 },
    variants: [
      { name: 'M113A1', year: 1964 }, { name: 'M113A2', year: 1979 },
      { name: 'M113A3', year: 1987 }
    ]
  },
  {
    key: 'afv_ot_m60', operators: ['BiH', 'Hrvatska', 'Jugoslavija'], serviceUntil: 2005,
    profile: { attack: -0.02, defense: 0, health: 0.02 },
    variants: [{ name: 'OT M-60P', year: 1965 }, { name: 'OT M-60PB', year: 1970 }]
  },
  {
    key: 'afv_bmp1', operators: ['Bugarska', 'Grčka', 'Rumunija', 'Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0.04, defense: -0.01, health: 0.02 },
    variants: [{ name: 'BMP-1', year: 1969 }, { name: 'BMP-1P', year: 1979 }, { name: 'MLI-84', year: 1985 }]
  },
  {
    key: 'afv_bmp2', operators: ['Bugarska', 'Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0.05, defense: 0, health: 0.02 },
    variants: [{ name: 'BMP-2', year: 1982 }, { name: 'BMP-2D', year: 1985 }]
  },
  {
    key: 'afv_m80', operators: ['BiH', 'Hrvatska', 'Srbija', 'Slovenija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.05, defense: 0.01, health: 0.03 },
    variants: [
      { name: 'BVP M-80', year: 1979 }, { name: 'BVP M-80A', year: 1985 },
      { name: 'BVP M-80AB1', year: 2020 }
    ]
  },
  {
    key: 'afv_bov', operators: ['BiH', 'Hrvatska', 'Srbija', 'Slovenija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.01, defense: 0.01, health: 0.01 },
    variants: [{ name: 'BOV-VP', year: 1983 }, { name: 'BOV-3', year: 1985 }, { name: 'BOV KIV', year: 2020 }]
  },
  {
    key: 'afv_leonidas', operators: ['Grčka'], serviceUntil: null,
    profile: { attack: -0.01, defense: 0.02, health: 0.03 },
    variants: [{ name: 'Leonidas I', year: 1982 }, { name: 'Leonidas II', year: 1987 }]
  },
  {
    key: 'afv_hmmwv', operators: ['Albanija', 'BiH', 'Hrvatska', 'Rumunija', 'Sjeverna Makedonija', 'Srbija'], serviceUntil: null,
    profile: { attack: -0.01, defense: 0.01, health: 0 },
    variants: [{ name: 'HMMWV M1114', year: 2000 }, { name: 'HMMWV M1151A1', year: 2008 }]
  },
  {
    key: 'afv_jltv', operators: ['Crna Gora', 'Hrvatska', 'Kosovo', 'Rumunija', 'Sjeverna Makedonija', 'Slovenija'], serviceUntil: null,
    profile: { attack: 0, defense: 0.04, health: 0.03 },
    variants: [{ name: 'Oshkosh JLTV M1278', year: 2019 }, { name: 'Oshkosh JLTV M1280', year: 2021 }]
  },
  {
    key: 'afv_patria', operators: ['Hrvatska', 'Sjeverna Makedonija', 'Slovenija'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.04, health: 0.06 },
    variants: [{ name: 'Patria AMV 8x8', year: 2008 }, { name: 'Patria AMV XP', year: 2017 }]
  },
  {
    key: 'afv_piranha', operators: ['Rumunija'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.04, health: 0.05 },
    variants: [{ name: 'Pirana IIIC', year: 2007 }, { name: 'Pirana V', year: 2019 }]
  },
  {
    key: 'afv_lazar', operators: ['Srbija'], serviceUntil: null,
    profile: { attack: 0.04, defense: 0.04, health: 0.06 },
    variants: [{ name: 'Lazar 1', year: 2008 }, { name: 'Lazar 2', year: 2013 }, { name: 'Lazar 3', year: 2017 }]
  },
  {
    key: 'afv_bradley', operators: ['Hrvatska'], serviceUntil: null,
    profile: { attack: 0.06, defense: 0.05, health: 0.04 },
    variants: [{ name: 'M2A2 ODS Bredli', year: 2023 }, { name: 'M2A2 ODS-SA Bredli', year: 2025 }]
  },
  {
    key: 'afv_stryker', operators: ['Bugarska', 'Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0.04, defense: 0.04, health: 0.05 },
    variants: [{ name: 'Strajker M1126 ICV', year: 2022 }, { name: 'Strajker Dragun M1296', year: 2026 }]
  },
  {
    key: 'afv_mrap', operators: ['Albanija', 'BiH', 'Hrvatska', 'Srbija'], serviceUntil: null,
    profile: { attack: -0.01, defense: 0.06, health: 0.05 },
    variants: [{ name: 'MaxxPro MRAP', year: 2009 }, { name: 'M-ATV', year: 2012 }, { name: 'M-20 MRAP 6x6', year: 2021 }]
  }
];

export { armoredVehicleFamilies };
