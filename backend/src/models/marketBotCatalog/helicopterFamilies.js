const helicopterFamilies = [
  {
    key: 'sikorsky_utility', profile: { attack: -0.06, defense: 0, health: 0.05 },
    variants: [
      { name: 'Sikorski H-19 Cikaso', year: 1950 }, { name: 'Sikorski H-34 Cokto', year: 1954 },
      { name: 'S-61 Morski kralj', year: 1961 }, { name: 'S-92M Superjastreb', year: 2028 }
    ]
  },
  {
    key: 'mil_transport', profile: { attack: -0.04, defense: -0.01, health: 0.08 },
    variants: [
      { name: 'Mi-4', year: 1953 }, { name: 'Mi-8T', year: 1967 },
      { name: 'Mi-17V-5', year: 1997 }, { name: 'Mi-171A3', year: 2024 }
    ]
  },
  {
    key: 'huey', profile: { attack: -0.01, defense: -0.02, health: 0.04 },
    variants: [
      { name: 'UH-1B Irokez', year: 1961 }, { name: 'UH-1H Hjui', year: 1967 },
      { name: 'UH-1N Dvostruki Hjui', year: 1970 }, { name: 'UH-1Y Otrov', year: 2008 }
    ]
  },
  {
    key: 'cobra', profile: { attack: 0.08, defense: -0.02, health: -0.01 },
    variants: [
      { name: 'AH-1G Kobra', year: 1967 }, { name: 'AH-1S Kobra', year: 1977 },
      { name: 'AH-1W Superkobra', year: 1986 }, { name: 'AH-1Z Poskok', year: 2010 }
    ]
  },
  {
    key: 'apache', profile: { attack: 0.09, defense: 0.03, health: 0.02 },
    variants: [
      { name: 'AH-64A Apac', year: 1986 }, { name: 'AH-64D Apac Dugi luk', year: 1997 },
      { name: 'AH-64E Apac Cuvar', year: 2013 }, { name: 'AH-64F Apac', year: 2030 }
    ]
  },
  {
    key: 'hind', profile: { attack: 0.08, defense: 0.01, health: 0.05 },
    variants: [
      { name: 'Mi-24D', year: 1973 }, { name: 'Mi-24V', year: 1976 },
      { name: 'Mi-35M', year: 2005 }, { name: 'Mi-35P Feniks', year: 2020 }
    ]
  },
  {
    key: 'chinook', profile: { attack: -0.05, defense: -0.02, health: 0.1 },
    variants: [
      { name: 'CH-47A Cinuk', year: 1962 }, { name: 'CH-47D Cinuk', year: 1982 },
      { name: 'CH-47F Cinuk', year: 2007 }, { name: 'CH-47F blok II', year: 2024 }
    ]
  },
  {
    key: 'black_hawk', profile: { attack: 0, defense: 0.02, health: 0.07 },
    variants: [
      { name: 'UH-60A Crni jastreb', year: 1979 }, { name: 'UH-60L Crni jastreb', year: 1989 },
      { name: 'UH-60M Crni jastreb', year: 2006 }, { name: 'UH-60V Crni jastreb', year: 2021 }
    ]
  },
  {
    key: 'kamov_attack', profile: { attack: 0.1, defense: 0, health: 0.01 },
    variants: [
      { name: 'Ka-25', year: 1965 }, { name: 'Ka-29', year: 1985 },
      { name: 'Ka-50 Crna ajkula', year: 1995 }, { name: 'Ka-52M Aligator', year: 2023 }
    ]
  },
  {
    key: 'tiger', profile: { attack: 0.08, defense: 0.02, health: -0.01 },
    variants: [
      { name: 'Tigar HAP', year: 2003 }, { name: 'Tigar UHT', year: 2005 },
      { name: 'Tigar HAD', year: 2012 }, { name: 'Tigar Mk III', year: 2030 }
    ]
  },
  {
    key: 'mangusta', profile: { attack: 0.07, defense: 0.01, health: 0 },
    variants: [
      { name: 'A129 Mangusta', year: 1990 }, { name: 'A129 CBT Mangusta', year: 2002 },
      { name: 'T129 ATAK', year: 2014 }, { name: 'T929 ATAK II', year: 2027 }
    ]
  },
  {
    key: 'lynx', profile: { attack: 0.02, defense: -0.02, health: -0.01 },
    variants: [
      { name: 'Vestlend Skaut', year: 1963 }, { name: 'Links AH.1', year: 1978 },
      { name: 'Super Links 300', year: 1990 }, { name: 'AW159 Divlja macka', year: 2013 }
    ]
  },
  {
    key: 'gazelle', profile: { attack: 0.01, defense: -0.04, health: -0.04 },
    variants: [
      { name: 'Alujet II', year: 1956 }, { name: 'SA-341 Gazela', year: 1971 },
      { name: 'SA-342 Gazela Gama', year: 1983 }, { name: 'H145M', year: 2015 }
    ]
  },
  {
    key: 'puma_nh90', profile: { attack: -0.02, defense: 0.03, health: 0.05 },
    variants: [
      { name: 'SA 330 Puma', year: 1968 }, { name: 'AS 532 Kugar', year: 1987 },
      { name: 'NH90 TTH', year: 2007 }, { name: 'NH90 Mk 2', year: 2025 }
    ]
  },
  {
    key: 'sea_stallion', profile: { attack: -0.02, defense: 0.04, health: 0.07 },
    variants: [
      { name: 'CH-53A Morski pastuv', year: 1966 }, { name: 'CH-53D Morski pastuv', year: 1969 },
      { name: 'MH-53E Morski zmaj', year: 1986 }, { name: 'CH-53K Kralj pastuva', year: 2022 }
    ]
  },
  {
    key: 'mi26_heavy', profile: { attack: -0.05, defense: 0.03, health: 0.09 },
    variants: [
      { name: 'Mi-6 Huk', year: 1959 }, { name: 'Mi-10 Harke', year: 1969 },
      { name: 'Mi-26 Halo', year: 1983 }, { name: 'Mi-26T2V', year: 2018 }
    ]
  },
];

export { helicopterFamilies };
