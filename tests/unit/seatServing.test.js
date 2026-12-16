import { describe, expect, it } from 'vitest';
import { seatHasServedMenu, seatShareIndex, waitRecoveryLabel } from '../../src/render/seatServing.js';

it('부분 제공 직전과 직후 같은 주문의 실제 회복만 표시한다', () => {
  const at = (...times) => times.map(waitRemainingMs => ({ orderId: 'order', waitRemainingMs }));
  expect(waitRecoveryLabel('order', at(85_000, 90_000), at(95_000, 100_000))).toBe('대기 +10초');
  expect(waitRecoveryLabel('order', at(98_390), at(100_000))).toBe('대기 +1.6초');
  expect(waitRecoveryLabel('order', at(98_390), at(98_390))).toBe('');
  expect(waitRecoveryLabel('order', at(98_390), at(null))).toBe('');
  expect(waitRecoveryLabel('other', at(98_390), at(100_000))).toBe('');
});

// D2 직장인 2인: 주문 하나(맥주 2 · 네기마 2)를 두 좌석이 함께 받는다.
function sharedOrderView(served) {
  return {
    seats: [
      { seatId: 'seat-02', orderId: 'D2-ORDER-002', occupied: true },
      { seatId: 'seat-03', orderId: 'D2-ORDER-002', occupied: true },
    ],
    orders: [{
      orderId: 'D2-ORDER-002',
      lines: [
        { menuId: 'beer', quantity: 2, served: served.beer ?? 0 },
        { menuId: 'negima', quantity: 2, served: served.negima ?? 0 },
      ],
    }],
  };
}

const seatOf = (view, seatId) => view.seats.find((seat) => seat.seatId === seatId);

describe('공유 주문 좌석 배분', () => {
  it('같은 주문을 공유하는 좌석에 순서를 매긴다', () => {
    const view = sharedOrderView({});
    expect(seatShareIndex(view.seats, seatOf(view, 'seat-02'))).toBe(0);
    expect(seatShareIndex(view.seats, seatOf(view, 'seat-03'))).toBe(1);
  });

  it('한 개만 냈으면 한 자리에만 놓인다', () => {
    const view = sharedOrderView({ negima: 1 });
    expect(seatHasServedMenu(view, seatOf(view, 'seat-02'), 'negima')).toBe(true);
    expect(seatHasServedMenu(view, seatOf(view, 'seat-03'), 'negima')).toBe(false);
  });

  it('공유 주문의 첫 잔은 실제 받은 두 번째 손님 앞에만 놓고 구저장 수량은 따로 배분한다', () => {
    const view = sharedOrderView({ beer: 1, negima: 2 });
    const [first, second] = view.seats;
    first.customerId = 'office-a';
    second.customerId = 'office-b';
    view.serviceHistory = [
      { orderId: second.orderId, customerId: second.customerId, menuId: 'beer' },
      { orderId: first.orderId, customerId: first.customerId, menuId: 'negima' },
    ];
    expect(seatHasServedMenu(view, first, 'beer')).toBe(false);
    expect(seatHasServedMenu(view, second, 'beer')).toBe(true);
    expect(seatHasServedMenu(view, first, 'negima')).toBe(true);
    expect(seatHasServedMenu(view, second, 'negima')).toBe(true);
  });

  it('두 개를 다 내면 두 자리 모두 놓인다', () => {
    const view = sharedOrderView({ negima: 2 });
    expect(seatHasServedMenu(view, seatOf(view, 'seat-02'), 'negima')).toBe(true);
    expect(seatHasServedMenu(view, seatOf(view, 'seat-03'), 'negima')).toBe(true);
  });

  it('메뉴별로 따로 센다', () => {
    const view = sharedOrderView({ negima: 2, beer: 1 });
    expect(seatHasServedMenu(view, seatOf(view, 'seat-03'), 'negima')).toBe(true);
    expect(seatHasServedMenu(view, seatOf(view, 'seat-03'), 'beer')).toBe(false);
  });

  it('혼자 앉은 손님(D1처럼 주문이 분리된 경우)은 그대로 하나만 보면 된다', () => {
    const view = {
      seats: [
        { seatId: 'seat-02', orderId: 'D1-ORDER-002-A' },
        { seatId: 'seat-03', orderId: 'D1-ORDER-002-B' },
      ],
      orders: [
        { orderId: 'D1-ORDER-002-A', lines: [{ menuId: 'negima', quantity: 1, served: 1 }] },
        { orderId: 'D1-ORDER-002-B', lines: [{ menuId: 'negima', quantity: 1, served: 0 }] },
      ],
    };
    expect(seatHasServedMenu(view, seatOf(view, 'seat-02'), 'negima')).toBe(true);
    expect(seatHasServedMenu(view, seatOf(view, 'seat-03'), 'negima')).toBe(false);
  });

  it('주문이 없는 빈 좌석은 아무것도 놓지 않는다', () => {
    const view = sharedOrderView({ negima: 2 });
    expect(seatHasServedMenu(view, { seatId: 'seat-06', orderId: null }, 'negima')).toBe(false);
  });
});
