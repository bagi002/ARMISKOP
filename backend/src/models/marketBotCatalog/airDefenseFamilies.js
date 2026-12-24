const airDefenseFamilies = [
  {
    key: 'ad_bofors_l70', operators: ['BiH', 'Hrvatska', 'Srbija', 'Turska', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: -0.02, defense: 0.02, health: -0.02 },
    variants: [{ name: 'Bofors L/70 40 mm', year: 1951 }, { name: 'Bofors L/70 BOFI', year: 1985 }]
  },
  {
    key: 'ad_s75', operators: ['Albanija', 'Bugarska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.04, defense: 0.02, health: 0 },
    variants: [{ name: 'S-75 Dvina', year: 1958 }, { name: 'S-75M Volhov', year: 1964 }]
  },
  {
    key: 'ad_hawk', operators: ['Grčka', 'Rumunija', 'Turska'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.04, health: 0 },
    variants: [
      { name: 'MIM-23A HAWK', year: 1960 }, { name: 'MIM-23B I-HAWK', year: 1971 },
      { name: 'HAWK PIP faza III', year: 1989 }, { name: 'HAWK XXI', year: 2005 }
    ]
  },
  {
    key: 'ad_s125', operators: ['Bugarska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.04, health: -0.01 },
    variants: [
      { name: 'S-125 Neva', year: 1961 }, { name: 'S-125M1 Neva-M1', year: 1978 },
      { name: 'S-125 Neva-M1T', year: 2011 }
    ]
  },
  {
    key: 'ad_kub', operators: ['BiH', 'Bugarska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.04, defense: 0.04, health: 0.02 },
    variants: [{ name: '2K12 KUB-M', year: 1970 }, { name: '2K12 KUB-M3', year: 1978 }, { name: 'KUB-M modernizovani', year: 2020 }]
  },
  {
    key: 'ad_strela10', operators: ['BiH', 'Bugarska', 'Hrvatska', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.02, defense: 0.02, health: -0.02 },
    variants: [{ name: '9K31 Strela-1', year: 1970 }, { name: '9K35 Strela-10M', year: 1979 }, { name: 'Strela-10M modernizovana', year: 2020 }]
  },
  {
    key: 'ad_crotale', operators: ['Grčka'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.04, health: -0.02 },
    variants: [{ name: 'Krotal R440', year: 1975 }, { name: 'Krotal NG/GR', year: 2003 }]
  },
  {
    key: 'ad_osa', operators: ['Bugarska', 'Grčka', 'Rumunija'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.04, health: 0 },
    variants: [{ name: '9K33 Osa-AK', year: 1975 }, { name: '9K33 Osa-AKM', year: 1980 }]
  },
  {
    key: 'ad_s200', operators: ['Bugarska', 'Rumunija'], serviceUntil: null,
    profile: { attack: 0.06, defense: 0.05, health: 0.02 },
    variants: [{ name: 'S-200VE Vega', year: 1984 }, { name: 'S-200VE modernizovani', year: 2001 }]
  },
  {
    key: 'ad_s300', operators: ['Bugarska', 'Grčka'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.07, health: 0.03 },
    variants: [{ name: 'S-300PMU', year: 1989 }, { name: 'S-300PMU-1', year: 1999 }]
  },
  {
    key: 'ad_rapier', operators: ['Turska'], serviceUntil: null,
    profile: { attack: 0.03, defense: 0.03, health: -0.02 },
    variants: [{ name: 'Rapira FSB1', year: 1983 }, { name: 'Rapira FSC', year: 1996 }]
  },
  {
    key: 'ad_patriot', operators: ['Grčka', 'Rumunija', 'Turska'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.09, health: 0.03 },
    variants: [
      { name: 'MIM-104 Patriot PAC-2', year: 1991 }, { name: 'Patriot PAC-3', year: 2001 },
      { name: 'Patriot PAC-3 MSE', year: 2020 }
    ]
  },
  {
    key: 'ad_pantsir', operators: ['Srbija'], serviceUntil: null,
    profile: { attack: 0.05, defense: 0.06, health: 0.01 },
    variants: [{ name: 'Pancir-S1E', year: 2020 }, { name: 'Pancir-S1M', year: 2025 }]
  },
  {
    key: 'ad_fk3', operators: ['Srbija'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.07, health: 0.02 },
    variants: [{ name: 'FK-3', year: 2022 }]
  },
  {
    key: 'ad_pasars', operators: ['Srbija'], serviceUntil: null,
    profile: { attack: 0.04, defense: 0.04, health: 0 },
    variants: [{ name: 'PASARS-16 Terminator', year: 2019 }, { name: 'PASARS-16 3P', year: 2023 }]
  },
  {
    key: 'ad_iris_t', operators: ['Bugarska'], serviceUntil: null,
    profile: { attack: 0.06, defense: 0.09, health: -0.01 },
    variants: [{ name: 'IRIS-T SLM Bugarska', year: 2027 }, { name: 'IRIS-T SLX Bugarska', year: 2030 }]
  },
  {
    key: 'ad_hisar_siper', operators: ['Turska'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.08, health: 0.01 },
    variants: [
      { name: 'HISAR-A+', year: 2021 }, { name: 'HISAR-O+', year: 2022 },
      { name: 'SIPER Blok 1', year: 2024 }, { name: 'SIPER Blok 2', year: 2026 }
    ]
  },
  {
    key: 'ad_strela2', operators: ['Albanija', 'BiH', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.01, defense: -0.04, health: -0.06 },
    variants: [{ name: '9K32 Strela-2', year: 1968 }, { name: '9K32M Strela-2M', year: 1971 }]
  },
  {
    key: 'ad_igla', operators: ['BiH', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0.02, defense: -0.03, health: -0.06 },
    variants: [{ name: '9K310 Igla-1', year: 1981 }, { name: '9K38 Igla', year: 1983 }]
  },
  {
    key: 'ad_mistral', operators: ['Hrvatska', 'Srbija', 'Slovenija'], serviceUntil: null,
    profile: { attack: 0.03, defense: -0.02, health: -0.05 },
    variants: [{ name: 'Mistral 2', year: 2000 }, { name: 'Mistral 3', year: 2023 }]
  }
];

export { airDefenseFamilies };
