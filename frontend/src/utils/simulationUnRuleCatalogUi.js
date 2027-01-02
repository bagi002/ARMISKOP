const unRuleTypeCatalog = {
  market_embargo: {
    label: 'Embargo na market',
    hint: 'Zabrana svake kupovine naoružanja sa vojnog marketa.',
    editor: 'toggle'
  },
  category_embargo: {
    label: 'Zabrana kategorija',
    hint: 'Zabrana kupovine izabranih kategorija naoružanja.',
    editor: 'categories'
  },
  un_tax: {
    label: 'UN taksa',
    hint: 'Procenat bruto prihoda poteza (teritorija, porez gradova, profit fabrika, razvojne kompanije i porez iseljenika) koji članica izdvaja UN, bez obzira na saldo.',
    editor: 'amount',
    unit: '%',
    minAmount: 0,
    maxAmount: 100,
    step: '0.1'
  },
  budget_fine: {
    label: 'Novčana kazna',
    hint: 'Fiksan iznos koji se svakog poteza naplaćuje dok traje prekršaj.',
    editor: 'amount',
    unit: 'EUR',
    minAmount: 1,
    step: '100'
  },
  army_points_limit: {
    label: 'Najviše poena vojske',
    hint: 'Zbir poena svih vojski članice ne smije preći ovu vrijednost.',
    editor: 'amount',
    minAmount: 0,
    step: '100'
  },
  territory_limit: {
    label: 'Najviše teritorija',
    hint: 'Broj teritorija članice ne smije preći ovu vrijednost.',
    editor: 'amount',
    minAmount: 0,
    step: '1'
  },
  category_quantity_limit: {
    label: 'Najviše komada po kategoriji',
    hint: 'Poseban maksimum za svaku izabranu kategoriju naoružanja.',
    editor: 'categoryAmounts',
    minAmount: 0,
    step: '1'
  }
};

const unClauseGroups = [
  {
    kind: 'restriction',
    title: 'Mjere koje važe odmah',
    hint: 'Primjenjuju se čim rezolucija bude usvojena.',
    types: ['market_embargo', 'category_embargo', 'un_tax']
  },
  {
    kind: 'limit',
    title: 'Obaveze članice',
    hint: 'Pragovi koje članica mora poštovati; prekoračenje se prikazuje kao prekršaj.',
    types: ['army_points_limit', 'territory_limit', 'category_quantity_limit']
  },
  {
    kind: 'sanction',
    title: 'Sankcije pri kršenju obaveza',
    hint: 'Aktiviraju se automatski dok članica krši bilo koju obavezu iz ove rezolucije.',
    types: ['market_embargo', 'category_embargo', 'un_tax', 'budget_fine']
  }
];

export { unClauseGroups, unRuleTypeCatalog };
