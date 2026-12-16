import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { STORY_GUESTS, returningCustomerId, storyGuestForCustomer } from '../../src/domain/businessDay/storyGuests.js';
import { randomizeBusinessDayRecord } from '../../src/domain/businessDay/randomizeBusinessDay.js';
import { guestSceneId, normalizeGuestStoryProgress, buildGuestMemoryFlags } from '../../src/domain/businessDay/guestMemory.js';
import { NEIGHBORHOOD_EPISODES } from '../../src/scenario/neighborhoodGuestStories.js';
import { REGULAR_EPISODES } from '../../src/scenario/regularGuestStories.js';
import { loadBusinessDay } from '../../src/application/ports/businessDayDefinition.js';
import { guestRelationships, relationshipRemark, pairHistory } from '../../src/scenario/guestRelationships.js';
import { buildGuestScene, guestJournalEntries } from '../../src/scenario/guestStories.js';

const record = day => {
  const raw = JSON.parse(readFileSync(new URL(`../../content/releases/${day}-business-day-${day === 'd1' ? 'definition' : 'domain'}.v1.json`, import.meta.url), 'utf8'));
  return raw.domain ?? raw;
};
function visit(dayId, key) {
  const original = record(dayId);
  const find = day => day.waves.flatMap(w => w.customers).find(c => storyGuestForCustomer(c.id)?.key === key);
  const customer = find(original) ?? find(randomizeBusinessDayRecord(original, { eveningCast: true }));
  return { dayId, customers: { [customer.id]: { ...customer, orderId: 'order' } },
    orders: { order: { id: 'order', status: 'completed', acceptedAtMs: 1, lines: [{ menuId: 'momo', seasoning: 'tare', quantity: 2 }] } },
    guestServings: [{ customerId: customer.id, menuId: 'momo', quality: 'Good' }] };
}
describe('동네 손님의 인물·이야기 정합성', () => {
  it.each(['d1', 'd2', 'd3', 'd4', 'd5', 'd6'])('%s 방문 순서를 바꿔도 각 손님은 고유한 인물·외형을 유지한다', day => {
    for (const seed of [1, 7, 42, 777]) {
      const guests = randomizeBusinessDayRecord(record(day), { seed }).waves.flatMap(w => w.customers).map(c => storyGuestForCustomer(c.id));
      expect(guests.every(Boolean)).toBe(true);
      expect(new Set(guests.map(g => g.key)).size).toBe(guests.length);
      expect(new Set(guests.map(g => g.artVariant ?? 'tsukioka')).size).toBe(guests.length);
    }
  });
  it('새 여섯 저녁에 두 세대 아홉 명씩을 다시 만나며, 익명 손님은 일행과 주문을 바꾸지 않는다', async () => {
    const profiles = Object.values(STORY_GUESTS);
    expect(profiles).toHaveLength(18);
    for (const origin of ['father', 'aki']) expect(profiles.filter(g => g.origin === origin)).toHaveLength(9);
    const extras = new Set();
    for (let seed = 1; seed <= 6; seed++) {
      const visits = [];
      const flagIds = [];
      for (const dayId of ['d1', 'd2', 'd3', 'd4', 'd5', 'd6']) {
        const options = { dayId, seed, fetchImpl: async () => ({ ok: true, json: async () => record(dayId) }) };
        const day = await loadBusinessDay(options);
        expect(day.ok).toBe(true);
        const guests = day.definition.waves.flatMap(w => w.customers);
        const keys = guests.map(c => storyGuestForCustomer(c.id)?.key).filter(Boolean);
        expect(new Set(keys).size).toBe(keys.length);
        visits.push(...keys);
        flagIds.push(...keys.map(key => 'guest:' + key + ':' + dayId + ':ordered'));
        if (dayId === 'd1' || dayId === 'd2') continue;
        const saved = await loadBusinessDay({ ...options, randomizationVersion: 2 });
        const withoutIds = d => d.definition.waves.map(w => w.customers.map(({ id, ...rest }) => rest));
        expect(withoutIds(day)).toEqual(withoutIds(saved));
        const oldGuests = saved.definition.waves.flatMap(w => w.customers);
        expect(oldGuests.every(c => storyGuestForCustomer(c.id))).toBe(true);
        const unknown = guests.filter(c => !storyGuestForCustomer(c.id));
        expect(unknown).toHaveLength(1);
        expect(unknown[0].id).toMatch(new RegExp('^' + dayId.toUpperCase() + '-EXTRA-[1-6]$'));
        extras.add(unknown[0].id);
      }
      const campaign = { campaign: { completedDayIds: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'] }, story: { flagIds } };
      expect(guestRelationships(campaign)).toEqual([]);
      for (const profile of profiles) expect(visits.filter(key => key === profile.key).length).toBeGreaterThanOrEqual(2);
    }
    expect(extras.size).toBe(24);
  });
  it('구 장부의 아홉 번째 만남에서 열린 결혼과 다섯 장을 그대로 보존한다', () => {
    const settlements = [];
    const state = { economy: { settlements } };
    const id = 'akane:hayato';
    for (const [i, chapters] of [1, 2, 2, 3, 3, 4, 4, 4, 5].entries()) {
      const serviceNumber = i * 3 + 7;
      settlements.push({ dayId: 'd6', serviceNumber, summary: { encounters: [id, id], expectedGuest: 'akane' } });
      const [story] = guestRelationships(state);
      expect(story.episodes).toHaveLength(chapters);
      expect(pairHistory(state)[0].count).toBe(i + 1);
      expect(story.episodes.at(-1).art === 'wedding').toBe(i === 8);
    }
    const [story] = guestRelationships(state);
    expect(story.episodes[2].lines.flat().join(' ')).toMatch(/데이트.*사귈래요.*오늘부터/);
    expect(story.episodes[3].lines[0][1]).toContain('나란히');
    expect(relationshipRemark('akane', [story])).toContain('사진');
    expect(story.episodes.at(-1).lines.flat().join(' ')).toContain('수첩');
    settlements.push({ dayId: 'd6', serviceNumber: 31, summary: { encounters: ['akane:hayato'] } });
    expect(guestRelationships(state)).toEqual([story]);
    settlements.push({ serviceNumber: 60, summary: { alleyVersion: 1, encounters: [id], expectedGuest: 'hayato' } });
    expect(guestRelationships(state)[0]).toEqual({ ...story, meetings: 10 });
    expect(story.episodes.map(e => e.chapter)).toEqual([1, 2, 3, 5, 7]);
  });

  it('다툼까지 본 구 장부는 지난 장을 건너뛰고 재회 수와 영업일 간격을 채운 뒤 청첩장으로 이어진다', () => {
    const settlements = [];
    const state = { economy: { settlements } };
    const chapters = () => guestRelationships(state)[0].episodes.map(e => e.chapter);
    for (let day = 7; day <= 23; day++) {
      const summary = { encounters: ['akane:hayato'] };
      if (day > 12) summary.alleyVersion = 1;
      settlements.push({ serviceNumber: day, summary });
    }
    expect(chapters()).toEqual([1, 2, 3, 5]);
    settlements.push({ serviceNumber: 24, summary: { alleyVersion: 1, encounters: [] } });
    expect(chapters()).toEqual([1, 2, 3, 5]);
    settlements.push({ serviceNumber: 25, summary: { alleyVersion: 1, encounters: ['akane:hayato'] } });
    expect(chapters()).toEqual([1, 2, 3, 5, 6]);
    expect(relationshipRemark('akane', guestRelationships(state))).toContain('청첩장');
  });

  it('이전 만남도 계속 세되 시간이 충분히 흘러도 실제 만남 횟수가 부족하면 다음 장을 열지 않는다', () => {
    const days = [7, 8, ...Array.from({ length: 16 }, (_, i) => 24 + i * 16)];
    const settlements = days.map(serviceNumber => ({
      serviceNumber, summary: { encounters: ['akane:hayato'], ...(serviceNumber > 8 && { alleyVersion: 1 }) },
    }));
    const [story] = guestRelationships({ economy: { settlements } });
    expect(story.episodes.map(e => e.meeting)).toEqual([1, 2, 4, 7, 10, 14, 18]);
    expect(story.episodes.slice(0, 3).map(e => e.serviceNumber)).toEqual([7, 8, 40]);
  });

  it('실제 일행만 교제·집 구하기·결혼에 맞춰 인사하고 주문과 음식 반응은 각자 말한다', () => {
    const business = { customers: {}, orders: {}, encounters: ['akane:hayato'], guestServings: [] };
    const pair = record('d6').waves.find(wave => wave.customers[0].groupId === 'D6-PAIR');
    const [akane, hayato] = pair.customers.map(({ groupId, order }, i) => {
      const id = returningCustomerId(i ? 'hayato' : 'akane');
      business.orders[order.id] = { ...order, acceptedAtMs: 1 };
      business.customers[id] = { id, groupId, orderId: order.id, phase: 'waiting' };
      return business.customers[id];
    });
    const scene = (count, key, beat = 'arrival', alleyVersion) => {
      const settlements = Array.from({ length: count }, (_, i) => ({ serviceNumber: i + 7, summary: { encounters: ['akane:hayato'], alleyVersion } }));
      const campaign = { campaign: { serviceNumber: count + 7 }, economy: { settlements } };
      return buildGuestScene({ dayId: 'd6', beat, key, campaign, business })?.lines.map(line => line.text);
    };
    const current = (count, key) => scene(count, key, 'arrival', 1)[0];
    expect(current(19, 'akane')).toContain('앞치마');
    expect(current(29, 'hayato')).toContain('집');
    expect(current(41, 'akane')).toContain('청첩장');
    expect(current(41, 'hayato')).toContain('청첩장');
    expect(current(55, 'hayato')).toContain('아내');
    expect(scene(3, 'akane')[0]).not.toContain('데이트');
    expect(scene(4, 'akane')).toEqual([expect.stringContaining('데이트'), expect.stringContaining('소금 모모 1개, 생맥주 1잔')]);
    expect(scene(4, 'hayato')).toEqual([expect.stringContaining('손잡고'), expect.stringContaining('타레 네기마 1개, 하이볼 1잔, 양배추 사라다 1개')]);
    expect(scene(6, 'akane')[0]).toContain('식탁');
    expect(scene(6, 'hayato')[0]).toContain('집');
    expect(scene(9, 'akane')[0]).toContain('남편');
    expect(scene(9, 'hayato')[0]).toContain('아내');
    expect(scene(10, 'akane')[0]).not.toBe(scene(9, 'akane')[0]);
    business.guestServings.push({ customerId: akane.id, menuId: 'momo', quality: 'Perfect' },
      { customerId: hayato.id, menuId: 'highball', quality: 'Fail' });
    expect(scene(9, 'akane', 'departure')[0]).toContain('촉촉');
    expect(scene(9, 'hayato', 'departure')[0]).toContain('마시기 어렵');
    hayato.groupId = null;
    expect(scene(4, 'akane')[0]).not.toContain('데이트');
    business.customers = { [akane.id]: akane };
    business.encounters = [];
    expect(scene(9, 'akane')[0]).toContain('사진');
    expect(scene(9, 'hayato')).toBeUndefined();
    business.orders[akane.orderId].acceptedAtMs = null;
    expect(scene(9, 'akane')).toBeUndefined();
  });

  it('세 단골 중 둘만 만나는 동안은 세 번째 인물의 이야기까지 열리지 않는다', () => {
    const settlements = [];
    const stories = () => guestRelationships({ economy: { settlements } });
    const night = (...encounters) => settlements.push({ serviceNumber: 7 + settlements.length, summary: { encounters } });
    for (let i = 0; i < 4; i++) night('mio:ren');
    expect(stories()).toEqual([]);
    night('ren:sae');
    expect(stories()[0].episodes.map(e => e.title)).toEqual(['빨간 연필']);
    night('mio:sae', 'mio:ren', 'ren:sae');
    expect(stories()[0].episodes.map(e => e.title)).toEqual(['빨간 연필', '가운데 자리']);
  });
  it('모든 단골이 오래 만나면 153쌍과 일곱 편의 마지막 장까지 남는다', () => {
    const keys = Object.keys(STORY_GUESTS).sort();
    const encounters = keys.flatMap((a, i) => keys.slice(i + 1).map(b => a + ':' + b));
    const settlements = Array.from({ length: 55 }, (_, i) => ({ serviceNumber: i + 7, summary: { encounters, alleyVersion: 1 } }));
    const campaign = { economy: { settlements } };
    expect(pairHistory(campaign)).toHaveLength(153);
    const stories = guestRelationships(campaign);
    expect(stories.map(s => s.episodes.length)).toEqual([7, 3, 3, 3, 3, 3, 3]);
    expect(stories[0].episodes.map(e => e.serviceNumber)).toEqual([7, 10, 16, 25, 35, 47, 61]);
    expect(stories[0].meetings).toBe(55);
    expect(stories[0].episodes.at(-1).art).toBe('wedding');
    for (const story of stories) {
      expect(story.episodes.at(-1).meeting).toBeGreaterThan(6);
      expect(story.members.some(key => relationshipRemark(key, stories))).toBe(true);
    }
  });

  for (const [key, episodes] of Object.entries({ ...NEIGHBORHOOD_EPISODES, ...REGULAR_EPISODES })) {
    for (const dayId of Object.keys(episodes)) it(`${key}/${dayId}: 실제 주문·제공을 읽고 장면/기억을 저장한다`, () => {
      const business = visit(dayId, key);
      const first = Object.keys(episodes)[0];
      const flagIds = first === dayId ? [] : [`guest:${key}:${first}:visited`, `guest:${key}:${first}:ordered`];
      const arrival = buildGuestScene({ dayId, key, beat: 'arrival', business, flagIds });
      expect(arrival.lines.at(-1).text).toContain('타레 모모 2개');
      const departure = buildGuestScene({ dayId, key, beat: 'departure', business, flagIds });
      expect(departure.lines[0].text).toContain('따뜻할 때');
      expect(departure.lines.every(l => [STORY_GUESTS[key].name, '아사노 아키'].includes(l.speakerName))).toBe(true);
      business.guestStory = normalizeGuestStoryProgress({ completedIds: [departure.sceneId], active: { sceneId: arrival.sceneId, lineIndex: 2 } }, dayId);
      expect(business.guestStory.active.lineIndex).toBe(2);
      expect(buildGuestMemoryFlags(business)).toContain(`guest:${key}:${dayId}:scene:departure`);
      expect(guestJournalEntries({ business, flagIds }).find(e => e.key === key && e.dayId === dayId).note).toBe(episodes[dayId].note);
      business.orders.order.acceptedAtMs = null;
      expect(buildGuestScene({ dayId, key, beat: 'arrival', business })).toBeNull();
    });
  }
  it('구 저장에서 나기를 여섯째 날 처음 만나면 첫 이야기를 하고 같은 사건만 기록한다', () => {
    const business = visit('d6', 'nagi');
    const scene = buildGuestScene({ dayId: 'd6', key: 'nagi', business, beat: 'arrival' });
    expect(scene.title).toBe(REGULAR_EPISODES.nagi.d4.title);
    business.guestStory = { completedIds: [guestSceneId('d6', 'departure', 'nagi')] };
    expect(guestJournalEntries({ business })[0].note).toBe(REGULAR_EPISODES.nagi.d4.note);
    expect(guestJournalEntries({ flagIds: buildGuestMemoryFlags(business) })[0].note).toBe(REGULAR_EPISODES.nagi.d4.note);
  });
  it('공용 주문의 기억은 일행과 함께 받은 음식임을 밝히고 미접수 수령은 기록하지 않는다', () => {
    const business = visit('d3', 'rin');
    business.customers.extra = { id: 'D3-EXTRA-1', orderId: 'order' };
    const flags = buildGuestMemoryFlags(business);
    expect(guestJournalEntries({ flagIds: flags })[0].served).toContain('일행이 함께 받은 모모');
    const next = buildGuestScene({ dayId: 'd5', key: 'rin', beat: 'arrival', business: visit('d5', 'rin'), flagIds: flags });
    expect(next.lines[0].text).toContain('일행이랑 같이 모모부터');
    business.orders.order.acceptedAtMs = null;
    expect(buildGuestMemoryFlags(business).some(id => id.includes(':served:'))).toBe(false);
  });
  it('실패한 식사를 칭찬하거나 미래 이야기를 수첩에 미리 쓰지 않는다', () => {
    const business = visit('d6', 'naoko');
    business.orders.order.status = 'failed';
    business.guestServings[0].quality = 'Fail';
    const scene = buildGuestScene({ dayId: 'd6', key: 'naoko', beat: 'departure', business });
    expect(scene.lines).toHaveLength(2);
    expect(scene.lines[0].text).toContain('먹기 어렵');
    const entries = guestJournalEntries({ business });
    expect(entries).toHaveLength(1);
    expect(entries[0].note).toContain('다 듣지 않았다');
    expect(normalizeGuestStoryProgress({ pendingIds: [guestSceneId('d6', 'arrival', 'naoko'), 'SCN-D6-UNKNOWN-ARRIVAL'] }, 'd6').pendingIds).toHaveLength(1);
  });
});
