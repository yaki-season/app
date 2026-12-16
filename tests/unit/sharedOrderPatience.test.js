import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildD1BusinessDayViewModel } from '../../src/application/businessDay/d1BusinessDayUiPort.js';
import { buildOrderTickets } from '../../src/render/orderTickets.js';
import { createBusinessDayDefinition, createD1BusinessDayState, advanceD1BusinessDay, dispatchD1Command } from '../../src/campaign-runtime.js';

function pair(day, { accept = true } = {}) {
  const record = JSON.parse(readFileSync(new URL(`../../content/releases/${day}-business-day-domain.v1.json`, import.meta.url), 'utf8'));
  const wave = record.waves.find(wave => wave.customers.some(customer => customer.groupId));
  const definition = createBusinessDayDefinition({ ...record, waves: [{ ...wave, atMs: 0, requiresOrderCompletionIds: [] }] }, { expectedId: day });
  let state = advanceD1BusinessDay(createD1BusinessDayState({ definition, runId: 'shared-patience', seed: 3 }), definition, 6000);
  let seq = 0;
  const dispatch = (type, fields) => {
    const result = dispatchD1Command(state, definition, { type, eventId: `patience-${++seq}`, ...fields });
    expect(result.applied).toBe(true); state = result.state;
  };
  const advance = (ms) => { state = advanceD1BusinessDay(state, definition, ms); };
  if (accept) {
    for (const order of Object.values(state.orders)) dispatch('accept-order', { orderId: order.id });
    advance(20000);
  }
  return { get: () => state, view: () => buildD1BusinessDayViewModel(state, definition), advance, dispatch };
}

describe('주문 소유 단위의 대기 회복', () => {
  it.each(['d2', 'd3'])('%s 공유 주문은 어느 좌석에 내도 동행 모두 회복한다', day => {
    const game = pair(day);
    const members = Object.values(game.get().customers);
    const before = members.map(customer => customer.waitRemainingMs);
    const order = Object.values(game.get().orders)[0];
    expect(order.customerIds).toHaveLength(2);
    const line = order.lines[0];
    game.dispatch('serve-item', { customerId: members[1].id, menuId: line.menuId, seasoning: line.seasoning, quality: 'Perfect' });
    expect(Object.values(game.get().customers).map(customer => customer.waitRemainingMs))
      .toEqual(before.map((remaining, index) => Math.min(members[index].patienceMs, remaining + 10000)));
  });
  it('D4 개별 주문은 동행의 다른 주문 인내심을 회복하지 않는다', () => {
    const game = pair('d4');
    const members = Object.values(game.get().customers);
    const otherBefore = members[1].waitRemainingMs;
    const order = game.get().orders[members[0].orderId];
    const line = order.lines[0];
    game.dispatch('serve-item', { customerId: members[0].id, menuId: line.menuId, seasoning: line.seasoning, quality: 'Perfect' });
    expect(game.get().customers[members[1].id].waitRemainingMs).toBe(otherBefore);
  });
});

describe('일행의 작업대 주문서', () => {
  it('D3 공유 주문을 접수한 뒤에만 공개하고 선택한 등급과 꼬치 양념별로 준비 수량을 센다', () => {
    const game = pair('d3', { accept: false });
    const items = [
      { id: 'p1', menuId: 'beer', quality: 'Fail' },
      { id: 'p2', menuId: 'beer', quality: 'Perfect' },
      { id: 'p3', menuId: 'negima', seasoning: 'tare', quality: 'Good' },
    ];
    const pending = game.view();
    expect(pending.seats.every(seat => seat.waitRemainingMs === null && !seat.remainingItems.length)).toBe(true);
    expect(pending.orders[0].lines).toEqual([]);
    expect(buildOrderTickets(pending, items, 'p2')).toMatchObject([{ status: 'ordering', lines: [] }]);
    game.dispatch('accept-order', { orderId: pending.orders[0].orderId });
    expect(buildOrderTickets(game.view(), items, 'p2')).toMatchObject([{
      shared: true, orderIds: [pending.orders[0].orderId],
      lines: [
        { menuId: 'beer', remaining: 2, ready: 2, selected: true, selectedQuality: 'Perfect',
          qualities: [{ quality: 'Perfect', count: 1 }, { quality: 'Fail', count: 1 }] },
        { seasoning: 'salt', ready: 0 },
        { seasoning: 'tare', ready: 1 },
      ],
    }]);
    items.push({ id: 'p4', menuId: 'beer', quality: 'Perfect' });
    expect(buildOrderTickets(game.view(), items, 'p4')[0].lines[0].qualities)
      .toEqual([{ quality: 'Perfect', count: 2 }]);
  });

  it('다시 구운 모모가 실패품보다 먼저 보이고, 직접 선택한 실물은 우선한다', () => {
    const game = pair('d4');
    const items = ['Fail', 'Fail', 'Perfect', 'Good'].map((quality, i) =>
      ({ id: 'p' + i, menuId: 'momo', seasoning: 'salt', quality }));
    const servings = id => buildOrderTickets(game.view(), items, id)[0].lines
      .filter(line => line.menuId === 'momo').map(line => line.qualities[0].quality);
    expect(servings()).toEqual(['Perfect', 'Good']);
    expect(servings('p0')).toEqual(['Fail', 'Perfect']);
    expect(servings('p3')).toEqual(['Good', 'Perfect']);
  });

  it('D4 각자의 주문과 대기를 한 장에 유지하고 실물 하나를 두 번 세지 않는다', () => {
    const game = pair('d4');
    game.advance(44_999);
    const stock = [{ id: 'p1', menuId: 'beer', quality: 'Perfect' }];
    const [ticket] = buildOrderTickets(game.view(), stock, 'p1');
    expect(ticket).toMatchObject({ shared: false, waitRemainingMs: 15_001, urgent: false });
    const beers = ticket.lines.filter(line => line.menuId === 'beer');
    expect(beers.map(line => line.seatIds)).toEqual(ticket.seatIds.map(id => [id]));
    expect(beers.map(line => line.ready)).toEqual([1, 0]);
    game.advance(1);
    const customerId = ticket.seats[0].customerId;
    game.dispatch('serve-item', { customerId, menuId: 'beer', quality: 'Good' });
    expect(buildOrderTickets(game.view())).toMatchObject([{
      urgent: true, waitRemainingMs: 15_000, seats: [{ waitRemainingMs: 25_000 }, { waitRemainingMs: 15_000 }],
    }]);
    game.dispatch('serve-item', { customerId, menuId: 'momo', seasoning: 'salt', quality: 'Perfect' });
    game.dispatch('serve-item', { customerId, menuId: 'cabbage-salad' });
    const [partial] = buildOrderTickets(game.view());
    expect(partial.seats[0]).toMatchObject({ phase: 'done', waitRemainingMs: null });
    expect(partial.lines.every(line => line.orderId === ticket.orderIds[1])).toBe(true);
    game.advance(15_000);
    expect(buildOrderTickets(game.view())).toEqual([]);
  });
});
