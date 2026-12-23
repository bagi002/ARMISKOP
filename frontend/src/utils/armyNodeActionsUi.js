import { resolveGroupDeleteError } from './armyCommandCenterUi.js';
import { resolveGroupTransferBlockReason } from './armyCrossTransferUi.js';
import { resolveFormationAction } from './armyFormationUi.js';

// Rijetke radnje jednog čvora sa opisom ili razlogom zabrane. Isti spisak nose meni „Još“ uz Naoružanje (REQ-SW-483) i
// ploča Rasporeda (REQ-SW-1417), da se radnja nigdje ne izgubi.
function listNodeMenuActions({ node, childCount, groups, handlers }) {
  const isHolding = node.type === 'holding';
  const isUnit = node.type === 'unit' && !node.isDefault;
  const formation = resolveFormationAction(node);
  return [
    {
      key: 'convert', icon: '⇅', label: isHolding ? 'Pretvori u jedinicu' : 'Pretvori u grupu',
      description: isHolding ? 'Naoružanje podstabla se upija, podčvorovi se brišu' : 'Naoružanje se raspoređuje u nove jedinice',
      onClick: () => handlers.onConvertGroup(node)
    },
    {
      key: 'army', icon: '➜', label: 'Prebaci u drugu vojsku', description: 'Cijeli čvor sa podstablom i naoružanjem',
      disabledReason: resolveGroupTransferBlockReason(node, groups), onClick: () => handlers.onGroupArmyTransfer(node)
    },
    formation ? {
      key: 'formation', icon: 'R', label: formation.label, description: formation.title, disabledReason: formation.disabledReason,
      onClick: () => handlers.onSetGroupFormation(node, formation.action)
    } : null,
    isUnit ? {
      key: 'disband', icon: '⚑', label: 'Raspusti jedinicu', description: 'Ljudstvo se demobiliše, naoružanje ide u Rezervu', tone: 'is-danger',
      onClick: () => handlers.onDisbandUnit?.(node)
    } : null,
    {
      key: 'delete', icon: '✕', label: 'Obriši čvor', description: 'Briše se samo prazan čvor', tone: 'is-danger',
      disabledReason: resolveGroupDeleteError(node, childCount), onClick: () => handlers.onDeleteGroup(node)
    }
  ].filter(Boolean);
}

// Sve radnje jednog izabranog čvora, složene po poslu, za ploču „Još radnji“ (REQ-SW-1417).
function listTaskActions({ node, childCount, groups, simulationId, isSaving = false, handlers, transfer = null, onUpgrade, onOpenWeapons, onOpenProcurement }) {
  const menu = Object.fromEntries(listNodeMenuActions({ node, childCount, groups, handlers }).map((item) => [item.key, item]));
  const isHolding = node.type === 'holding';
  const wait = (item) => (item && isSaving && !item.disabledReason ? { ...item, disabledReason: 'Sačekaj da se prethodna izmjena sačuva.' } : item);
  const sections = [
    {
      key: 'sastav', label: 'Sastav',
      items: [
        { key: 'edit', icon: '✎', label: 'Izmijeni', description: 'Naziv, nadređena grupa, tip i ljudstvo', onClick: () => handlers.onEditGroup(node) },
        isHolding ? {
          key: 'child', icon: '+', label: 'Nova podgrupa', description: 'Grupa ili jedinica ispod ove', onClick: () => handlers.onCreateChild(node),
          disabledReason: node.canAddChild === false ? 'Najviše 4 nivoa ispod vojske' : ''
        } : null,
        wait(menu.formation), menu.convert, menu.army
      ]
    },
    {
      key: 'naoruzanje', label: 'Naoružanje',
      items: [
        wait({ key: 'upgrade', icon: '▲', label: 'Modernizuj iz Rezerve', description: 'Slabije naoružanje se mijenja jačim iz Rezerve', onClick: onUpgrade }),
        handlers.onPullFromLessElite ? wait({ key: 'pull', icon: '★', label: 'Uzmi od manje elitnih', description: 'Jače naoružanje dolazi iz manje elitnih jedinica, a slabije ide njima', onClick: () => handlers.onPullFromLessElite(node) }) : null,
        transfer ? { key: 'transfer', icon: '+', label: 'Prebaci iz Rezerve', description: 'Izaberi vrstu i količinu za ovu jedinicu', disabledReason: transfer.hasStacks ? '' : 'Rezerva je prazna', onClick: transfer.open } : null,
        handlers.onConsolidateWeapons ? wait({ key: 'consolidate', icon: '≡', label: 'Grupiši naoružanje po tipu', description: 'Manje različitih tipova po jedinici, komad za komad', onClick: () => handlers.onConsolidateWeapons(node) }) : null,
        { key: 'weapons', icon: '›', label: 'Cijelo naoružanje', description: 'Otvara karticu Naoružanje za ovaj izbor', onClick: () => onOpenWeapons() },
        { key: 'procurement', icon: '›', label: 'Nabavke', description: 'Ugovori i naručivanje onoga što fali', onClick: onOpenProcurement },
        node.locationName ? { key: 'map', icon: '›', label: 'Na mapi', description: `Glavna mapa partije: ${node.locationName}`, to: `/simulations/${simulationId}/map?unit=${node.id}` } : null
      ]
    },
    { key: 'ukidanje', label: 'Ukidanje', items: [wait(menu.disband), wait(menu.delete)] }
  ];
  return sections.map((section) => ({ ...section, items: section.items.filter(Boolean) }));
}

// Više izabranih grupa: samo radnje koje važe za sve njih odjednom. counts je broj jedinica koje mogu promijeniti sastav.
function listBatchTaskActions({ counts, isSaving = false, onUpgrade, onSetFormation, onOpenProcurement }) {
  const wait = isSaving ? 'Sačekaj da se prethodna izmjena sačuva.' : '';
  return [
    {
      key: 'sastav', label: 'Sastav',
      items: [
        { key: 'reserve', icon: 'R', label: `U rezervni sastav (${counts.reserve})`, description: 'Manje održavanje, ali jedinice ne idu u bitke', disabledReason: counts.reserve ? wait : 'Nijedna izabrana jedinica ne može u rezervni sastav.', onClick: () => onSetFormation('reserve') },
        { key: 'activate', icon: 'A', label: `Aktiviraj (${counts.activate})`, description: 'Jedinice se vraćaju iz rezervnog sastava', disabledReason: counts.activate ? wait : 'Nijedna izabrana jedinica nije u rezervnom sastavu.', onClick: () => onSetFormation('activate') }
      ]
    },
    {
      key: 'naoruzanje', label: 'Naoružanje',
      items: [
        { key: 'upgrade', icon: '▲', label: 'Modernizuj iz Rezerve', description: 'Slabije naoružanje se mijenja jačim iz Rezerve', disabledReason: wait, onClick: onUpgrade },
        { key: 'procurement', icon: '›', label: 'Nabavke', description: 'Ugovori i naručivanje onoga što fali', onClick: onOpenProcurement }
      ]
    }
  ];
}

export { listBatchTaskActions, listNodeMenuActions, listTaskActions };
