const unRuleTypeCatalog = {
  market_embargo: {
    label: 'Embargo na market',
    hint: 'Zabrana svake kupovine naoruzanja sa vojnog marketa.',
    editor: 'toggle'
  },
  category_embargo: {
    label: 'Zabrana kategorija',
    hint: 'Zabrana kupovine izabranih kategorija naoruzanja.',
    editor: 'categories'
  },
  un_tax: {
    label: 'UN taksa',
    hint: 'Procenat bruto prihoda poteza (teritorija, porez gradova i profit fabrika) koji clanica izdvaja UN, bez obzira na saldo.',
    editor: 'amount',
    unit: '%',
    minAmount: 0,
    maxAmount: 100,
    step: '0.1'
  },
  budget_fine: {
    label: 'Novcana kazna',
    hint: 'Fiksan iznos koji se svakog poteza naplacuje dok traje prekrsaj.',
    editor: 'amount',
    unit: 'EUR',
    minAmount: 1,
    step: '100'
  },
  army_points_limit: {
    label: 'Najvise poena vojske',
    hint: 'Zbir poena svih vojski clanice ne sme preci ovu vrednost.',
    editor: 'amount',
    minAmount: 0,
    step: '100'
  },
  territory_limit: {
    label: 'Najvise teritorija',
    hint: 'Broj teritorija clanice ne sme preci ovu vrednost.',
    editor: 'amount',
    minAmount: 0,
    step: '1'
  },
  category_quantity_limit: {
    label: 'Najvise komada po kategoriji',
    hint: 'Poseban maksimum za svaku izabranu kategoriju naoruzanja.',
    editor: 'categoryAmounts',
    minAmount: 0,
    step: '1'
  }
};

const unClauseGroups = [
  {
    kind: 'restriction',
    title: 'Mere koje vaze odmah',
    hint: 'Primenjuju se cim rezolucija bude usvojena.',
    types: ['market_embargo', 'category_embargo', 'un_tax']
  },
  {
    kind: 'limit',
    title: 'Obaveze clanice',
    hint: 'Pragovi koje clanica mora postovati; prekoracenje se prikazuje kao prekrsaj.',
    types: ['army_points_limit', 'territory_limit', 'category_quantity_limit']
  },
  {
    kind: 'sanction',
    title: 'Sankcije pri krsenju obaveza',
    hint: 'Aktiviraju se automatski dok clanica krsi bilo koju obavezu iz ove rezolucije.',
    types: ['market_embargo', 'category_embargo', 'un_tax', 'budget_fine']
  }
];

export { unClauseGroups, unRuleTypeCatalog };
