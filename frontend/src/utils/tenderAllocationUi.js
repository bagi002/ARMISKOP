// Ugovor sa tendera u obliku koji koristi obican prozor za raspored ugovora (REQ-SW-301).
function tenderContractForAllocation(tender) {
  if (!tender?.contractId || !tender.allocationPending) return null;
  const bid = tender.bids?.find((entry) => entry.id === tender.awardedBidId);
  return {
    id: tender.contractId,
    armyId: tender.armyId,
    productName: bid?.productName ?? `novi model (razvija ${bid?.companyName ?? 'kompanija'})`,
    category: tender.category,
    quantity: Number(bid?.quantity ?? tender.quantity)
  };
}

export { tenderContractForAllocation };
