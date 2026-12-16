import { it, expect } from 'vitest';
import d6 from '../../content/releases/d6-business-day-domain.v1.json';
import { SPECIALS } from '../../src/config/specials.js';
import { loadBusinessDay } from '../../src/application/ports/businessDayDefinition.js';
import { validateOpening } from '../../src/domain/businessDay/evening.js';

const load = (serviceNumber, specialId) => loadBusinessDay({
  dayId: 'd6', seed: 17, serviceNumber, specialId,
  fetchImpl: async () => ({ ok: true, json: async () => d6 }),
});

it('특선은 첫 판매일에 일행의 모모 한 개만 바꾸고, 전날 저장과 주문 순서를 유지한다', async () => {
  const legacy = await load(29);
  for (const item of Object.values(SPECIALS)) {
    expect((await load(item.day - 1, item.id)).ok).toBe(false);
    const { orders, totals, definition } = await load(item.day, item.id);
    const expected = structuredClone(legacy.orders);
    const line = expected.find(o => o.orderId === 'D6-ORDER-002').lines[0];
    line.menuId = item.id;
    line.seasoning = item.seasoning === 'salt' ? 'salt' : 'tare';
    expect(orders).toEqual(expected);
    expect(totals).toEqual(legacy.totals);
    expect(definition.economy.menuPrices[item.id]).toBe(item.price);
  }
  expect((await load(29)).orders).toEqual(legacy.orders);
});

it('특선 손질은 첫 판매일 다음부터 오늘 고른 메뉴로 한 판만 할 수 있다', () => {
  const plan = { dayId: 'd6', id: 'evening', seed: 7, version: 5, expected: null, specialId: 'yagen' };
  const accepts = (serviceNumber, trays) => validateOpening({ ...plan, trays }, {
    campaign: { dayId: 'd6', serviceNumber }, economy: { settlements: [] },
  });
  expect(accepts(10, { yagen: 1 })).toBe(false);
  expect(accepts(11, { yagen: 1, momo: 1 })).toBe(true);
  expect(accepts(11, { yagen: 2 })).toBe(false);
  expect(accepts(11, { shishito: 1 })).toBe(false);
});
