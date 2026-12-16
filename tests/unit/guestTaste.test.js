import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SPECIALS } from '../../src/config/specials.js';
import { recordVisits, visitHistory } from '../../src/domain/businessDay/evening.js';
import { guestVisit } from '../../src/domain/businessDay/guestMemory.js';
import { GUEST_TASTES, orderTaste, tasteHistory } from '../../src/domain/businessDay/guestTaste.js';
import { randomizeReturningGuests } from '../../src/domain/businessDay/randomizeBusinessDay.js';
import { STORY_GUESTS, returningCustomerId, storyGuestForCustomer } from '../../src/domain/businessDay/storyGuests.js';
import { buildGuestScene, guestJournalEntries } from '../../src/scenario/guestStories.js';

const day = JSON.parse(readFileSync(new URL('../../content/releases/d6-business-day-domain.v1.json', import.meta.url)));
const campaign = { campaign: { serviceNumber: 28 }, economy: { settlements: [] } };
const orders = day.waves.flatMap(w => w.customers.map(c => c.order));

function dinner(key, menu) {
  const id = returningCustomerId(key);
  const order = { ...menu, customerIds: [id], acceptedAtMs: 0, status: 'completed' };
  const guestServings = menu.lines.flatMap(({ menuId, quantity, seasoning }) =>
    Array.from({ length: quantity }, () => ({ orderId: menu.id, customerId: id, menuId, seasoning,
      quality: menuId === 'cabbage-salad' ? null : 'Perfect' })));
  return { dayId: 'd6', customers: { [id]: { id, orderId: menu.id } }, orders: { [menu.id]: order }, guestServings };
}

describe('단골의 취향과 실제 저녁', () => {
  it('첫날 양념 선택 없이 구운 기본 소금 네기마 두 개를 모두 완벽하게 내야 맞춘다', () => {
    const first = JSON.parse(readFileSync(new URL('../../content/releases/d1-business-day-definition.v1.json', import.meta.url)));
    const business = dinner('tsukioka', first.waves[0].customers[0].order);
    for (const item of business.guestServings) if (item.menuId === 'negima') item.seasoning = 'salt';
    expect(recordVisits(business)[0].tasteMatched).toBe(true);
    business.guestServings.at(-1).quality = 'Good';
    expect(recordVisits(business)[0].tasteMatched).toBeUndefined();
  });

  it('연인이 함께 오는 영업에서도 18명 모두 특선과 무관하게 기존 배정으로 맞출 수 있다', () => {
    const guests = new Map();
    for (let seed = 1; seed <= 60; seed++) {
      const cast = randomizeReturningGuests(day, seed, { couple: true });
      for (const { id, order } of cast.waves.flatMap(w => w.customers)) {
        if (order.id === 'D6-ORDER-002') continue;
        const key = storyGuestForCustomer(id)?.key;
        if (orderTaste(key, { order: { ...order, acceptedAtMs: 0 } })) guests.set(key, order);
      }
    }
    expect([...guests.keys()].sort()).toEqual(Object.keys(STORY_GUESTS).sort());
    for (const [key, order] of guests) {
      const business = dinner(key, order);
      const taste = GUEST_TASTES[key];
      const wants = item => taste.menuId ? item.menuId === taste.menuId : item.seasoning === taste.seasoning;
      const items = business.guestServings;
      items.sort((a, b) => (wants(b) - wants(a)) * (taste.how === 'last' ? -1 : 1));
      expect(recordVisits(business)[0].tasteMatched, key).toBe(true);
      if (taste.how === 'perfect') items.find(wants).quality = 'Good';
      else items.reverse();
      expect(recordVisits(business)[0].tasteMatched, key).toBeUndefined();
    }
  });

  it('공동 주문·미접수·구 저장·중도 이탈은 개인 취향으로 세지 않고 같은 날은 한 번만 센다', () => {
    const business = dinner('tsukioka', orders[7]);
    const order = business.orders[orders[7].id];
    const visits = recordVisits(business);
    const entry = { serviceNumber: 7, summary: { visits } };
    const economy = { settlements: [{ dayId: 'd1', summary: {} }, entry, entry] };
    expect(tasteHistory({ economy }).get('tsukioka')).toEqual({ count: 1, last: 7 });
    order.acceptedAtMs = null;
    expect(orderTaste('tsukioka', guestVisit(business))).toBeNull();
    order.acceptedAtMs = 0;
    order.status = 'abandoned';
    expect(recordVisits(business)[0].tasteMatched).toBeUndefined();
    order.status = 'completed';
    business.customers.friend = { id: returningCustomerId('ren'), orderId: order.id };
    expect(recordVisits(business)).toEqual(['tsukioka', 'ren'].map(key => ({ key, shared: true, dishes: [] })));
    const old = dinner('tsukioka', orders[7]);
    old.guestServings.pop();
    expect(recordVisits(old)[0].tasteMatched).toBeUndefined();
  });

  it('잘 구운 꼬치와 덜 맞는 하이볼을 같이 내면 하이볼을 짚고, 반대로 내면 꼬치를 짚는다', () => {
    const business = dinner('fumi', orders[2]);
    const reply = () => buildGuestScene({ key: 'fumi', dayId: 'd6', business, campaign, beat: 'departure' }).lines[0].text;
    business.guestServings[1].quality = 'OK';
    expect(reply()).toContain('하이볼');
    business.guestServings[1].quality = 'Perfect';
    business.guestServings[0].quality = 'Good';
    expect(reply()).toContain('네기마');
  });

  it.each(Object.values(SPECIALS))('$name 주문·배웅·재방문 수첩에서 특선 이름을 기억한다', item => {
    const menu = structuredClone(orders[1]);
    menu.lines[0] = { menuId: item.id, seasoning: item.seasoning === 'tare' ? 'tare' : 'salt', quantity: 1 };
    const business = dinner('ren', menu);
    for (const beat of ['arrival', 'departure']) {
      const scene = buildGuestScene({ key: 'ren', dayId: 'd6', business, campaign, beat });
      expect(scene.lines.at(-1).text).toContain(item.name);
    }
    const economy = { settlements: [{ serviceNumber: 27, summary: { visits: recordVisits(business) } }] };
    expect(visitHistory({ economy })[0].lastMeal).toContain(item.name);
    expect(guestJournalEntries({ campaign: { ...campaign, economy } })[0].served).toContain(item.name);
  });
});
