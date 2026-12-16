import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { D1BusinessDayRuntime } from '../../src/application/businessDay/d1BusinessDayRuntime.js';
import { createBusinessDayDefinition, createD1BusinessDayState } from '../../src/domain/businessDay/d1BusinessDay.js';
import { savedTsukiokaRequest, tsukiokaRequest, tsukiokaRequestFlag } from '../../src/domain/businessDay/tsukiokaRequest.js';

const definition = createBusinessDayDefinition(JSON.parse(readFileSync(
  new URL('../../content/releases/d2-business-day-domain.v1.json', import.meta.url), 'utf8',
)));
const customerId = 'REGULAR_TSUKIOKA';
const flags = memory => ['guest:tsukioka:d1:visited', 'guest:tsukioka:d1:visit:' + memory];

function openDay() {
  const state = createD1BusinessDayState({ definition, runId: 'request' });
  const day = new D1BusinessDayRuntime({ definition, campaignRuntime: {}, state });
  day.advance(6000);
  return day;
}

function accept(day) {
  const { orderId } = day.getState().customers[customerId];
  day.dispatch({ eventId: 'order', type: 'accept-order', orderId });
}

function serve(day, menuId, quality = 'Good') {
  expect(day.dispatch({ eventId: menuId, type: 'serve-item', customerId, menuId, quality }).applied).toBe(true);
}

it('미접수·다른 날·다른 주문·기억 없는 저장에서는 부탁을 만들지 않는다', () => {
  const day = openDay();
  const ids = flags('beer-only');
  expect(tsukiokaRequest(day.getState(), ids)).toBeNull();
  accept(day);
  const state = day.getState();
  expect(tsukiokaRequest(state, ['guest:tsukioka:d1:visited'])).toBeNull();
  expect(tsukiokaRequest({ ...state, dayId: 'd3' }, ids)).toBeNull();
  state.orders[state.customers[customerId].orderId].lines[1].quantity = 2;
  expect(tsukiokaRequest(state, ids)).toBeNull();
});

it.each([
  ['complete-beer', 'first', 'beer', 'matched', 'fulfilled'],
  ['complete-negima', 'first', 'momo', 'missed', 'missed'],
  ['beer-only', 'first', 'momo', 'missed', 'missed'],
  ['negima-only', 'first', 'beer', 'matched', 'fulfilled'],
  ['short-negima', 'first', 'momo', 'missed', 'missed'],
  ['empty', 'any', null, 'matched', 'fulfilled'],
  ['fail-beer', 'retry', 'beer', 'matched', 'fulfilled'],
  ['fail-negima', 'retry', 'momo', 'pending', 'fulfilled'],
])('%s 기억으로 접수하고 첫 잔 뒤 복원해 모모까지 받는다', (memory, kind, menuId, partial, final) => {
  const day = openDay();
  const ids = flags(memory);
  const request = () => tsukiokaRequest(day.getState(), ids);
  accept(day);
  expect(request()).toEqual({ memory, kind, menuId, firstMenuId: null, status: 'pending' });
  expect(tsukiokaRequestFlag(request())).toBeNull();
  serve(day, 'beer');
  expect(day.restore(JSON.parse(JSON.stringify(day.getState()))).ok).toBe(true);
  expect(request()).toMatchObject({ firstMenuId: 'beer', status: partial });
  serve(day, 'momo');
  expect(request().status).toBe(final);
  expect(day.getState().orders['D2-ORDER-001'].status).toBe('completed');
  const flag = tsukiokaRequestFlag(request());
  expect(savedTsukiokaRequest([...ids, flag])).toEqual(request());
});

it('첫 꼬치가 부탁에 맞아도 이탈하면 실패하며 실패한 잔은 정상 수령에서 제외한다', () => {
  const day = openDay();
  const ids = flags('beer-only');
  const request = () => tsukiokaRequest(day.getState(), ids);
  accept(day);
  const start = day.getState();
  serve(day, 'momo');
  expect(request()).toMatchObject({ firstMenuId: 'momo', status: 'matched' });
  day.advance(91000);
  expect(request().status).toBe('failed');
  day.restore(start);
  serve(day, 'beer', 'Fail');
  expect(request()).toMatchObject({ firstMenuId: null, status: 'failed' });
  const flag = tsukiokaRequestFlag(request());
  expect(savedTsukiokaRequest([...ids, flag])).toEqual(request());
  expect(savedTsukiokaRequest([...ids, flag, 'guest:tsukioka:d2:request:fulfilled:momo'])).toBeNull();
});
