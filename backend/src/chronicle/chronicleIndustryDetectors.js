// Vesti iz industrije: krize kompanija, novi proizvodi, ugovori o nabavci (REQ-SW-275).
const CONTRACT_DETAIL_LIMIT = 5;

function companyRef(id, industry) {
  return { id: Number(id), name: industry.companies[id]?.name ?? '' };
}

function detectCompanyStatus(prev, next, turnNumber) {
  return Object.entries(next.companies).flatMap(([id, company]) => {
    const before = prev.companies[id];
    if (!before || before.status === company.status) return [];
    const ref = companyRef(id, next);
    if (company.status === 'crisis') {
      return [{ key: `company_crisis:${id}:${turnNumber}`, type: 'company_crisis', category: 'industry', importance: 45, payload: { company: ref } }];
    }
    if (before.status === 'crisis') {
      return [{ key: `company_recovery:${id}:${turnNumber}`, type: 'company_recovery', category: 'industry', importance: 35, payload: { company: ref, status: company.status } }];
    }
    return [];
  });
}

function groupProductsByCompany(productIds, products) {
  const groups = new Map();
  productIds.forEach((id) => {
    const product = products[id];
    if (!groups.has(product.companyId)) groups.set(product.companyId, []);
    groups.get(product.companyId).push({ id: Number(id), name: product.name, category: product.category });
  });
  return [...groups.entries()];
}

// Svi novi proizvodi poteza su jedna vest, grupisani po kompaniji.
function detectProducts(prev, next, turnNumber) {
  const launched = Object.keys(next.products).filter((id) => !prev.products[id]);
  if (!launched.length) return [];
  const companies = groupProductsByCompany(launched, next.products).map(([companyId, products]) => ({
    company: { id: companyId, name: next.companies[companyId]?.name ?? '' }, products
  }));
  return [{
    key: `product_launch:world:${turnNumber}`, type: 'product_launch', category: 'industry',
    importance: 33 + Math.min(10, launched.length),
    payload: { count: launched.length, companies }
  }];
}

// Ugovori su vec sortirani po vrednosti; jedna vest po drzavi kupcu.
function detectContracts(contracts, turnNumber) {
  const byState = new Map();
  contracts.forEach((contract) => {
    if (!byState.has(contract.state.id)) byState.set(contract.state.id, []);
    byState.get(contract.state.id).push(contract);
  });
  return [...byState.entries()].map(([stateId, list]) => {
    const totalValue = list.reduce((sum, contract) => sum + contract.value, 0);
    return {
      key: `arms_contracts:${stateId}:${turnNumber}`,
      type: 'arms_contracts',
      category: 'industry',
      importance: Math.min(35, 20 + Math.round(Math.log10(Math.max(1, totalValue)) * 2)),
      payload: {
        state: list[0].state,
        count: list.length,
        totalValue,
        quantity: list.reduce((sum, contract) => sum + contract.quantity, 0),
        contracts: list.slice(0, CONTRACT_DETAIL_LIMIT).map(({ company, product, quantity, value }) => ({ company, product, quantity, value }))
      }
    };
  });
}

function detectIndustryChanges(prev, next, contracts, turnNumber) {
  const before = prev?.industry;
  const after = next?.industry;
  if (!before?.companies || !after?.companies) return [];
  return [
    ...detectCompanyStatus(before, after, turnNumber),
    ...detectProducts(before, after, turnNumber),
    ...detectContracts(contracts, turnNumber)
  ];
}

export { detectIndustryChanges };
