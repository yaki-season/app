import { STREET_SERIALS } from '../../scenario/streetSerials.js';
import { SEASON_TRADITIONS } from '../../scenario/seasonTraditions.js';
import { STREET_APPOINTMENTS } from './randomizeBusinessDay.js';
import { settledEvenings } from './relationshipGroups.js';

const seasonLength = 24;
const starts = { bookshop: 14, transfer: 24, festival: 36, lastbus: 48 };
const gaps = [0, 7, 8, 9, 10];
const chapters = new Map();
const traditions = new Map();

function chapterId(serial, chapter, route) {
  return 'street/' + serial.id + '/' + chapter + (chapter > 3 ? '/' + route : '');
}

for (const serial of STREET_SERIALS) {
  function register(scene, chapter, route) {
    const id = chapterId(serial, chapter, route);
    chapters.set(id, {
      ...scene, id, chapter, serialId: serial.id, route, branchPoint: chapter === 3,
      kicker: serial.title + ' · ' + chapter + '장',
      passResult: scene.passResult ?? null,
    });
  }
  serial.chapters.forEach((scene, i) => register(scene, i + 1));
  serial.routes.forEach(({ chapters: path }, route) => path.forEach((scene, i) => register(scene, i + 4, route)));
}

for (const season of SEASON_TRADITIONS) {
  for (const episode of season.episodes) traditions.set(episode.id, { episode, season });
}

export function seasonAt(number) {
  if (!Number.isInteger(number) || number < 7) return null;
  const elapsed = number - 7;
  const index = Math.floor(elapsed / seasonLength);
  const season = SEASON_TRADITIONS[index % SEASON_TRADITIONS.length];
  return { year: Math.floor(index / SEASON_TRADITIONS.length) + 1, day: elapsed % seasonLength + 1,
    season: season.title, seasonId: season.id, atmosphere: season.atmosphere };
}

// 그해에 떠올린 기억까지 ID에 남겨 다음 해에 다른 선택을 해도 예전 수첩은 바뀌지 않는다.
function seasonalScene(episode, season, year, memory) {
  return {
    ...episode, year, traditionId: episode.id, id: ['season', episode.id, year, memory].join('/'),
    kicker: year + '년 차 ' + season.title + (memory === 'first' ? '' : ' · 돌아온 계절'),
    lines: memory === 'first' ? episode.lines : [episode.memory[memory], ...episode.returnLines],
  };
}

export function streetScene(id) {
  if (chapters.has(id)) return chapters.get(id);
  if (typeof id !== 'string' || !id.startsWith('season/')) return null;
  const [, key, year, memory, ...rest] = id.split('/');
  const item = traditions.get(key);
  if (!item || rest.length || !/^[1-9]\d*$/.test(year) || !Number.isSafeInteger(Number(year))
    || !['first', '0', '1', '2'].includes(memory) || (year === '1' && memory !== 'first')) return null;
  return seasonalScene(item.episode, item.season, Number(year), memory);
}

// 장부에서 실제로 열린 마지막 장을 찾는다. 3장에서 지켜보면 손님 본인의 계획을 따른다.
function progress(serial, history) {
  const last = history.findLast(record => record.scene.serialId === serial.id);
  const chapter = last?.scene.chapter ?? 0;
  const route = chapter === 3 ? (last.choice === 0 ? 0 : 1) : last?.scene.route;
  const next = chapters.get(chapterId(serial, chapter + 1, route));
  const due = last ? last.number + (gaps[chapter] ?? 0) : starts[serial.id];
  return { last, next, due, ending: chapter === 5 ? serial.routes[route] : null };
}

export function streetCandidates(number, history) {
  const calendar = seasonAt(number);
  if (!calendar) return [];
  const due = STREET_SERIALS.map(serial => progress(serial, history))
    .filter(item => item.next && number >= item.due)
    .sort((a, b) => a.due - b.due).map(item => item.next);
  const season = SEASON_TRADITIONS.find(s => s.id === calendar.seasonId);
  // 동석이 필요한 풍습은 계절 내내 기다린다. 혼자 오는 날의 일은 한꺼번에 몰리지 않게 한다.
  if (number >= 10) {
    season.episodes.forEach((episode, i) => {
      if (episode.members.length === 1) {
        const lead = episode.members[0];
        // 지난 사건에 등장한 인물은 잠시 쉬고 다른 단골에게 차례를 돌린다.
        if (calendar.day < 1 + i * 7 || history.some(
          record => number - record.number < 5 && record.scene.members.includes(lead))) return;
      }
      const previous = history.findLast(record => record.scene.traditionId === episode.id);
      if (previous?.scene.year === calendar.year) return;
      const memory = previous ? (previous.choice === -1 ? 2 : previous.choice) : 'first';
      due.push(seasonalScene(episode, season, calendar.year, memory));
    });
  }
  return due;
}

export function streetReport(campaign) {
  const number = campaign?.campaign?.serviceNumber;
  const calendar = seasonAt(number);
  if (!calendar) return null;
  const history = [];
  for (const [n, summary] of settledEvenings(campaign)) {
    const event = summary?.nightIncident;
    const scene = chapters.get(event?.id);
    if (scene && [-1, 0, 1].includes(event.choice)) history.push({ number: n, scene, choice: event.choice });
  }
  const serials = [];
  for (const serial of STREET_SERIALS) {
    const { last, ending } = progress(serial, history);
    if (!last) continue;
    const { scene, choice } = last;
    serials.push({ id: serial.id, title: serial.title, lead: serial.lead, chapter: scene.chapter,
      number: last.number, members: scene.members, ending,
      status: ending?.status ?? scene.choices[choice]?.result ?? scene.passResult ?? scene.title });
  }
  serials.sort((a, b) => b.number - a.number);
  // 엿새마다 한 번씩, 결말에 따라 달라진 단골들이 번갈아 찾아온다.
  const finished = serials.filter(item => item.ending && item.number < number);
  const slot = Math.floor((number - 7) / 6);
  const guest = (number - 7) % 6 === 0 && finished.length ? finished[slot % finished.length] : null;
  const visitor = guest?.ending.regular ?? null;
  return { ...calendar, serials, visitor, appointment: STREET_APPOINTMENTS[visitor] ?? null };
}
