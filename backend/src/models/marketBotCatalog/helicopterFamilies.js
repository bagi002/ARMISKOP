const helicopterFamilies = [
  {
    key: 'heli_mi4', operators: ['Albanija', 'Bugarska', 'Rumunija', 'Jugoslavija'], serviceUntil: 1980,
    profile: { attack: -0.06, defense: -0.03, health: 0.02 },
    variants: [{ name: 'Mi-4A', year: 1956 }, { name: 'Mi-4ME', year: 1965 }]
  },
  {
    key: 'heli_mi2', operators: ['Bugarska', 'Rumunija', 'Jugoslavija'], serviceUntil: 2010,
    profile: { attack: -0.04, defense: -0.04, health: -0.03 },
    variants: [{ name: 'Mi-2', year: 1968 }, { name: 'Mi-2URN', year: 1974 }, { name: 'Mi-2URP', year: 1985 }]
  },
  {
    key: 'heli_mi8_17', operators: ['BiH', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Sjeverna Makedonija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: -0.02, defense: 0, health: 0.08 },
    variants: [
      { name: 'Mi-8T', year: 1968 }, { name: 'Mi-8MT', year: 1981 },
      { name: 'Mi-17', year: 1984 }, { name: 'Mi-17V-5', year: 2016 }
    ]
  },
  {
    key: 'heli_uh1', operators: ['Albanija', 'BiH', 'Grčka', 'Hrvatska', 'Sjeverna Makedonija', 'Turska'], serviceUntil: null,
    profile: { attack: -0.01, defense: -0.02, health: 0.04 },
    variants: [{ name: 'AB-204B', year: 1961 }, { name: 'UH-1H Hjui', year: 1967 }, { name: 'AB-205A', year: 1969 }]
  },
  {
    key: 'heli_alouette3_iar316', operators: ['Albanija', 'Rumunija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: -0.01, defense: -0.04, health: -0.04 },
    variants: [{ name: 'SA-316B Aluet III', year: 1971 }, { name: 'IAR-316B', year: 1971 }, { name: 'SA-319B Aluet III', year: 1974 }]
  },
  {
    key: 'heli_gazelle', operators: ['BiH', 'Hrvatska', 'Srbija', 'Slovenija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.02, defense: -0.04, health: -0.04 },
    variants: [
      { name: 'SA-341H Gazela', year: 1973 }, { name: 'SA-342H Gazela Gama', year: 1984 },
      { name: 'SA-342L1 Gazela', year: 1991 }
    ]
  },
  {
    key: 'heli_iar330', operators: ['Rumunija'], serviceUntil: null,
    profile: { attack: 0, defense: 0.01, health: 0.06 },
    variants: [{ name: 'IAR-330L Puma', year: 1975 }, { name: 'IAR-330 SOCAT', year: 2001 }, { name: 'IAR-330 Puma Naval', year: 2007 }]
  },
  {
    key: 'heli_bell212_412', operators: ['Albanija', 'Crna Gora', 'Hrvatska', 'Slovenija', 'Turska'], serviceUntil: null,
    profile: { attack: -0.02, defense: 0, health: 0.05 },
    variants: [{ name: 'AB-212', year: 1976 }, { name: 'Bell 412EP', year: 1998 }, { name: 'Bell 412EPI', year: 2015 }]
  },
  {
    key: 'heli_mi24_35', operators: ['Bugarska', 'Hrvatska', 'Srbija', 'Sjeverna Makedonija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.08, defense: 0.02, health: 0.05 },
    variants: [{ name: 'Mi-24D', year: 1976 }, { name: 'Mi-24V', year: 1985 }, { name: 'Mi-35M', year: 2019 }]
  },
  {
    key: 'heli_cougar', operators: ['Albanija', 'Bugarska', 'Turska'], serviceUntil: null,
    profile: { attack: -0.01, defense: 0.03, health: 0.07 },
    variants: [{ name: 'AS-532UL Kugar', year: 1993 }, { name: 'AS-532AL Kugar', year: 1998 }]
  },
  {
    key: 'heli_black_hawk', operators: ['Albanija', 'Hrvatska', 'Turska'], serviceUntil: null,
    profile: { attack: 0, defense: 0.03, health: 0.08 },
    variants: [
      { name: 'S-70A-28 Black Hawk', year: 1993 }, { name: 'UH-60M Black Hawk', year: 2022 }
    ]
  },
  {
    key: 'heli_apache', operators: ['Grčka'], serviceUntil: null,
    profile: { attack: 0.1, defense: 0.04, health: 0.03 },
    variants: [{ name: 'AH-64A+ Apac', year: 1995 }, { name: 'AH-64DHA Apac', year: 2007 }]
  },
  {
    key: 'heli_chinook', operators: ['Grčka', 'Turska'], serviceUntil: null,
    profile: { attack: -0.03, defense: -0.01, health: 0.1 },
    variants: [{ name: 'CH-47C Cinuk', year: 1981 }, { name: 'CH-47D Cinuk', year: 1990 }, { name: 'CH-47F Cinuk', year: 2017 }]
  },
  {
    key: 'heli_nh90', operators: ['Grčka'], serviceUntil: null,
    profile: { attack: -0.01, defense: 0.04, health: 0.07 },
    variants: [{ name: 'NH90 TTH IOC+', year: 2011 }, { name: 'NH90 TTH FOC', year: 2015 }]
  },
  {
    key: 'heli_h145m', operators: ['Srbija'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.01, health: 0 },
    variants: [{ name: 'H145M', year: 2019 }, { name: 'H145M HForce', year: 2023 }]
  },
  {
    key: 'heli_t129', operators: ['Turska'], serviceUntil: null,
    profile: { attack: 0.09, defense: 0.03, health: 0.01 },
    variants: [{ name: 'T129A ATAK', year: 2014 }, { name: 'T129B ATAK', year: 2015 }, { name: 'T129 ATAK faza 2', year: 2021 }]
  },
  {
    key: 'heli_aw169m', operators: ['Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0.01, defense: 0.02, health: 0.02 },
    variants: [{ name: 'AW169M Sjeverna Makedonija', year: 2026 }]
  },
  {
    key: 'heli_aw149', operators: ['Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0, defense: 0.03, health: 0.07 },
    variants: [{ name: 'AW149 Sjeverna Makedonija', year: 2027 }]
  }
];

export { helicopterFamilies };
