import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { loadBusinessDay } from '../../src/application/ports/businessDayDefinition.js';
import { businessDayOrders, businessDayUnlocks } from '../../src/content/loader.js';

const fetchRelease = (edit = () => {}) => async (url) => {
  const data = JSON.parse(readFileSync(new URL(`../..${url}`, import.meta.url), 'utf8'));
  edit(data);
  return { ok: true, json: async () => data };
};
const load = (dayId, options = {}) => loadBusinessDay({
  dayId, seed: 12345, fetchImpl: fetchRelease(), ...options,
});
const party = ({ orders }) => orders.filter(order => order.groupId);

describe('공개 영업일의 해금과 고유 주문', () => {
  it.each([
    ['d1', 4, 4, 8, 2],
    ['d2', 6, 5, 10, 1],
    ['d3', 8, 7, 16, 1],
    ['d4', 8, 8, 19, 2],
    ['d5', 9, 9, 20, 2],
    ['d6', 10, 10, 22, 2],
  ])('%s의 두 방문자와 실제 예약 건수, 제공 수량을 구분한다', async (dayId, customers, orders, items, cost) => {
    const day = await load(dayId);
    expect(day.ok).toBe(true);
    expect(day.totals).toEqual({ customers, orders, items });
    expect(day.orders).toEqual(businessDayOrders(day.definition));
    expect(party(day)).toHaveLength(cost);
    expect(party(day).flatMap(order => order.customerIds)).toHaveLength(2);
    expect(new Set(day.orders.map(order => order.orderId)).size).toBe(orders);
    expect(day.unlocks).toBe(businessDayUnlocks(dayId));
    expect(await load(dayId)).toEqual(day);
  });

  it('첫날 네기마와 맥주에서 시작해 모모, 조립 양념, 사이드와 하이볼, 토리카와를 순서대로 연다', async () => {
    const first = await load('d1');
    expect(first.unlocks.menuIds).toEqual(['negima', 'beer']);
    expect(first.unlocks.skewerMenuIds).toEqual(['negima']);
    expect(first.orders[0].lines[1].seasoning).toBe('salt');
    expect(first.definition.waves[0].customers[0].order.lines[1].seasoning).toBe('none');
    expect(() => first.unlocks.menuIds.push('momo')).toThrow();
    const second = businessDayUnlocks('d2');
    expect(second.skewerMenuIds).toEqual(['negima', 'momo']);
    expect(second.seasoningIds).toEqual(['salt']);
    expect(businessDayUnlocks('d3').seasoningIds).toEqual(['salt', 'tare']);
    expect(businessDayUnlocks('d4').menuIds).toEqual([...second.menuIds, 'cabbage-salad', 'highball']);
    expect(businessDayUnlocks('d5').skewerMenuIds).toEqual(['negima', 'momo', 'kawa']);
    expect(businessDayUnlocks('d6').menuIds).toEqual(businessDayUnlocks('d5').menuIds);
    const fetchImpl = vi.fn();
    expect((await load('d7', { fetchImpl })).ok).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('둘째 날에는 츠키오카의 첫 주문을 지키고 다른 손님은 섞는다. v2의 기존 배정도 복구한다', async () => {
    const fresh = await load('d2');
    const other = await load('d2', { seed: 2 });
    for (const day of [fresh, other]) {
      expect(day.orders[0].customerIds).toEqual(['REGULAR_TSUKIOKA']);
      expect(day.orders[0].lines.map(line => line.menuId)).toEqual(['beer', 'momo']);
    }
    expect(fresh.orders.slice(1)).not.toEqual(other.orders.slice(1));
    const a = await load('d2', { randomizationVersion: 2 });
    const b = await load('d2', { seed: 2, randomizationVersion: 2 });
    expect(fresh.orders.map(order => order.lines)).toEqual(a.orders.map(order => order.lines));
    expect(a.orders[0].customerIds).not.toEqual(b.orders[0].customerIds);
    expect(b.orders[0].customerIds).toEqual([b.definition.waves[0].customers[0].id]);
    expect(a.orders.map(order => order.lines)).toEqual(b.orders.map(order => order.lines));
  });

  it.each(['d2', 'd3'])('%s의 구 저장은 실제로 뽑은 공유 메뉴를 한 번만 센다', async dayId => {
    const a = await load(dayId, { randomizationVersion: 1 });
    const b = await load(dayId, { randomizationVersion: 1, seed: 2 });
    expect(party(a)[0].lines[1]).toMatchObject({ menuId: 'momo', seasoning: 'salt' });
    expect(party(b)[0].lines[1]).toMatchObject({ menuId: 'negima', seasoning: 'salt' });
    expect(a.totals).toEqual(b.totals);
    if (dayId === 'd3') expect(party(a)[0].lines[2]).toMatchObject({ menuId: 'negima', seasoning: 'tare' });
  });

  it.each([
    ['d1', day => { day.economy.menuPrices.momo = 4; }],
    ['d2', day => { day.waves[0].customers[0].order.lines[1].seasoning = 'tare'; }],
    ['d2', day => { day.waves[1].customers[1].order.lines[1].quantity = 3; }],
    ['d2', day => {
      day.stationProcesses = { assembly: { items: { momo: { seasoningPolicy: { options: ['salt', 'tare'] } } } } };
    }],
    ['d3', day => { day.waves[1].customers[1].order.id = 'other-order'; }],
    ['d4', day => { day.stationProcesses.assembly = { items: { kawa: {} } }; }],
    ['d4', day => { day.waves[1].customers[1].order = day.waves[1].customers[0].order; }],
    ['d5', day => { day.totals.items++; }],
  ])('%s의 잘못된 메뉴·주문·합계를 거부한다', async (dayId, edit) => {
    const day = await load(dayId, { randomizationVersion: 1, fetchImpl: fetchRelease(edit) });
    expect(day.ok).toBe(false);
    expect(day.error.code).toMatch(/INVALID/);
  });
});
