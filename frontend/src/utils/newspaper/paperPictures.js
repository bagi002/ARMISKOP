import { createPhotoDesk } from './photoLibrary.js';
import { frameOfStates, mapNames, prepareNewsMap, resolveStoryStates } from './paperMap.js';

// Slika uz članak (REQ-SW-1380, REQ-SW-1381): karta iz partije za rat i granice, grafikon za brojke, inače arhivska fotografija.
const MAP_TYPES = new Set([
  'war_start', 'war_end', 'peace', 'ceasefire', 'ceasefire_end', 'war_joined', 'war_exit', 'war_anniversary', 'battle_end', 'battle_report', 'war_report', 'bloodiest_battle', 'uprising',
  'city_occupied', 'city_liberated', 'territory_change', 'state_unification', 'independence_vote', 'confederation_founded',
  'confederation_dissolved', 'confederation_joined', 'confederation_left', 'diplo_alliance_notice', 'diplo_treaty_signed', 'diplo_ultimatum_sent'
]);
const MAP_LIMIT = { war: 4, other: 2 };
const CHART_LIMIT = 6;
const MAP_STATES = 6;
const LINE_PLOT = { 1: 118, 2: 180 };
const BAR_ROW = 25;

const linkIds = (story, kind) => [...new Set((story.links ?? []).filter((link) => link.kind === kind).map((link) => Number(link.id)))];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function pictureHeight(picture, width, span = 1) {
  if (picture.kind === 'chart') return picture.chart.kind === 'bars' ? picture.chart.rows.length * BAR_ROW : LINE_PLOT[span] ?? LINE_PLOT[1];
  const ratio = picture.kind === 'map' ? picture.ratio : picture.photo.height / picture.photo.width;
  if (picture.isWorld) return Math.round(width * clamp(ratio, 0.5, 0.86));
  return Math.round(width * (span > 1 ? clamp(ratio, 0.46, 0.62) : clamp(ratio, 0.55, 0.85)));
}

function joinNames(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} i ${names.at(-1)}`;
}

// Vijesti o samoj konfederaciji i njenim članicama: karta uvijek pokazuje i republike.
const isAboutMembers = (type) => type === 'independence_vote' || type.startsWith('confederation_');

function mapCaption(names, isChanged, unions = []) {
  const border = unions.length ? ` Deblja granica: ${joinNames(unions)}.` : '';
  const place = `${names.length ? `Na karti: ${joinNames(names)}.` : 'Granice država na dan izdanja.'}${border}`;
  return isChanged ? `${place} Crveno: promijenilo vlasnika od prošlog broja.` : place;
}

// Potpis karte svijeta mora stati u jedan red: duži bi je istisnuo sa strane „Svijet u brojkama“ u užem prelomu.
function worldCaption(isChanged, hasUnions) {
  if (!hasUnions) return mapCaption([], isChanged);
  return `Granice na dan izdanja; deblja: konfederacija.${isChanged ? ' Crveno: novi vlasnik od prošlog broja.' : ''}`;
}

function createPictureDesk({ edition, seed }) {
  const photos = createPhotoDesk(seed, edition?.year);
  const visuals = edition.visuals ?? {};
  const news = visuals.map ? prepareNewsMap(visuals.map) : null;
  const usedMaps = new Set();
  const usedCharts = new Set();
  const mapCount = { war: 0, other: 0 };

  const mapOf = (story) => {
    if (!news || !MAP_TYPES.has(story.type)) return null;
    const group = story.category === 'war' ? 'war' : 'other';
    // Vijest o ratu često ima samo vezu na rat, pa države na karti daju njegovi učesnici.
    const atWar = linkIds(story, 'war').flatMap((warId) => visuals.map.wars?.[warId] ?? []);
    const shown = resolveStoryStates(news, [...new Set([...linkIds(story, 'state'), ...atWar])], isAboutMembers(story.type));
    const { openIds } = shown;
    const stateIds = shown.stateIds.slice(0, MAP_STATES);
    const cityIds = linkIds(story, 'city');
    const id = `karta:${[...stateIds].sort((a, b) => a - b).join('-')}:${cityIds.join('-')}`;
    if (!stateIds.length || usedMaps.has(id) || mapCount[group] >= MAP_LIMIT[group]) return null;
    usedMaps.add(id);
    mapCount[group] += 1;
    const frame = frameOfStates(news, stateIds);
    return { kind: 'map', id, news, frame, stateIds, cityIds, openIds, ratio: frame.height / frame.width,
      caption: mapCaption(mapNames(news, stateIds), frame.hasChanges, mapNames(news, openIds)) };
  };

  const chartOf = (story) => {
    const chart = visuals.storyCharts?.[story.key];
    if (!chart || usedCharts.has(chart.id) || usedCharts.size >= CHART_LIMIT) return null;
    usedCharts.add(chart.id);
    return { kind: 'chart', id: `grafikon:${chart.id}`, chart };
  };

  const photoPicture = (photo) => (photo ? { kind: 'photo', id: `foto:${photo.id}`, photo } : null);

  return {
    forStory: ({ story, isLead }) => mapOf(story) ?? (isLead ? null : chartOf(story)) ?? photoPicture(photos.forStory(story)),
    fillers: (section, count) => photos.fillers(section, count).map(photoPicture),
    worldMap() {
      if (!news) return null;
      const frame = frameOfStates(news, []);
      return { kind: 'map', id: 'karta:svijet', news, frame, stateIds: [], cityIds: [], openIds: [], ratio: frame.height / frame.width, isWorld: true,
        caption: worldCaption(frame.hasChanges, news.confederations.size > 0) };
    }
  };
}

export { createPictureDesk, pictureHeight };
