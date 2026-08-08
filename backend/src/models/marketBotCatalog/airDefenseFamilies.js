const airDefenseFamilies = [
  {
    key: 'bofors', profile: { attack: -0.01, defense: 0.04, health: -0.02 },
    variants: [
      { name: 'Bofors 40 mm L/60', year: 1934 }, { name: 'Bofors 40 mm L/70', year: 1951 },
      { name: 'Bofors 40 mm Trojstvo', year: 1985 }, { name: 'Bofors 40 Mk4', year: 2012 }
    ]
  },
  {
    key: 'nike', profile: { attack: 0.04, defense: 0.03, health: -0.03 },
    variants: [
      { name: 'MIM-3 Najk Ajaks', year: 1953 }, { name: 'MIM-14 Najk Herkules', year: 1958 },
      { name: 'Unapredjeni Najk Herkules', year: 1961 }, { name: 'Najk Zevs B', year: 1963 }
    ]
  },
  {
    key: 'hawk', profile: { attack: 0.02, defense: 0.04, health: 0 },
    variants: [
      { name: 'MIM-23A HAWK', year: 1960 }, { name: 'MIM-23B unapredjeni HAWK', year: 1971 },
      { name: 'HAWK PIP faza III', year: 1989 }, { name: 'HAWK XXI', year: 2005 }
    ]
  },
  {
    key: 's_series', profile: { attack: 0.05, defense: 0.06, health: 0.02 },
    variants: [
      { name: 'S-25 Berkut', year: 1955 }, { name: 'S-75 Dvina', year: 1957 },
      { name: 'S-300PMU-2', year: 1997 }, { name: 'S-400 Triumf', year: 2007 },
      { name: 'S-500 Prometej', year: 2025 }
    ]
  },
  {
    key: 'patriot', profile: { attack: 0.03, defense: 0.08, health: 0.02 },
    variants: [
      { name: 'MIM-104 Patriot PAC-1', year: 1984 }, { name: 'Patriot PAC-2 GEM', year: 1990 },
      { name: 'Patriot PAC-3', year: 2001 }, { name: 'Patriot PAC-3 MSE', year: 2016 }
    ]
  },
  {
    key: 'buk', profile: { attack: 0.05, defense: 0.05, health: 0.01 },
    variants: [
      { name: '9K37 Buk', year: 1980 }, { name: 'Buk-M1', year: 1983 },
      { name: 'Buk-M2', year: 2008 }, { name: 'Buk-M3 Viking', year: 2016 }
    ]
  },
  {
    key: 'tor', profile: { attack: 0.01, defense: 0.07, health: 0.03 },
    variants: [
      { name: '9K330 Tor', year: 1986 }, { name: 'Tor-M1', year: 1991 },
      { name: 'Tor-M2U', year: 2012 }, { name: 'Tor-M2KM', year: 2016 }
    ]
  },
  {
    key: 'pantsir', profile: { attack: 0.04, defense: 0.06, health: 0.01 },
    variants: [
      { name: '2K22 Tunguska', year: 1982 }, { name: 'Pancir-S1', year: 2008 },
      { name: 'Pancir-S2', year: 2015 }, { name: 'Pancir-SM', year: 2024 }
    ]
  },
  {
    key: 'nasams', profile: { attack: 0.02, defense: 0.07, health: -0.01 },
    variants: [
      { name: 'NASAMS 1', year: 1998 }, { name: 'NASAMS 2', year: 2007 },
      { name: 'NASAMS 3', year: 2019 }, { name: 'NASAMS AMRAAM-ER', year: 2025 }
    ]
  },
  {
    key: 'iris_t', profile: { attack: 0.03, defense: 0.08, health: -0.02 },
    variants: [
      { name: 'IRIS-T SLS', year: 2015 }, { name: 'IRIS-T SLM', year: 2022 },
      { name: 'IRIS-T SLX', year: 2027 }, { name: 'IRIS-T HYDEF', year: 2032 }
    ]
  },
  {
    key: 'iron_dome', profile: { attack: -0.01, defense: 0.1, health: 0 },
    variants: [
      { name: 'Gvozdena kupola blok I', year: 2011 }, { name: 'Gvozdena kupola blok II', year: 2015 },
      { name: 'Pokretna Gvozdena kupola', year: 2021 }, { name: 'Gvozdena kupola blok III', year: 2028 }
    ]
  },
  {
    key: 'spaag', profile: { attack: 0.05, defense: 0, health: -0.01 },
    variants: [
      { name: 'ZSU-57-2', year: 1957 }, { name: 'ZSU-23-4 Silka', year: 1965 },
      { name: 'M53/59 Praga', year: 1972 }, { name: 'Gepard 1A2', year: 1980 }
    ]
  },
  {
    key: 'crotale', profile: { attack: 0.04, defense: 0.02, health: -0.02 },
    variants: [
      { name: 'Krotal R440', year: 1971 }, { name: 'Krotal NG', year: 1990 },
      { name: 'VL MICA', year: 2005 }, { name: 'VL MICA NG', year: 2024 }
    ]
  },
  {
    key: 'rapier', profile: { attack: 0.03, defense: 0.03, health: -0.01 },
    variants: [
      { name: 'Bladhaund Mk 1', year: 1958 }, { name: 'Rapira', year: 1971 },
      { name: 'Rapira FSC', year: 1996 }, { name: 'Nebeska Sablja', year: 2021 }
    ]
  },
  {
    key: 'manpads', profile: { attack: 0.06, defense: -0.06, health: -0.06 },
    variants: [
      { name: 'Strela-2', year: 1968 }, { name: 'Strela-2M', year: 1971 },
      { name: 'Igla-1', year: 1981 }, { name: 'Verba 9K333', year: 2015 }
    ]
  },
  {
    key: 'sea_sparrow', profile: { attack: 0.05, defense: 0.03, health: 0 },
    variants: [
      { name: 'RIM-7 Morski vrabac', year: 1976 }, { name: 'RIM-116 RAM', year: 1993 },
      { name: 'RIM-162 ESSM', year: 2004 }, { name: 'ESSM Blok 2', year: 2020 }
    ]
  },
];

export { airDefenseFamilies };
