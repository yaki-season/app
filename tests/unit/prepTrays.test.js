import { describe, expect, it } from 'vitest';
import { prepRules } from '../../src/domain/businessDay/prepRules.js';
import { createD1CookStations } from '../../src/render/cookStations.js';

const day = (dayId, prepTrays) => createD1CookStations({ dayId, prepTrays });
const order = (orderId, menuId, seasoning = 'salt', remaining = 1, acceptedAtMs = 0) => ({
  orderId, acceptedAtMs, status: 'accepted', lines: [{ menuId, seasoning, remaining }],
});
const assemble = cook => cook.currentRecipe().forEach(part => cook.clickIngredient(part));
const restore = (source, dayId) => {
  const next = day(dayId);
  expect(next.restore(source.snapshot(20), 30).ok).toBe(true);
  return next;
};

describe('조립대의 손질한 판', () => {
  it('첫 세 날은 한 판, 이후 두 판이고 새 꼬치는 배운 다음 날에 준비한다', () => {
    const menus = ['negima', 'momo', 'kawa'];
    [1, 1, 2, 2, 2, 3].forEach((n, i) => {
      const dayId = 'd' + (i + 1);
      expect(prepRules(dayId)).toEqual({ capacity: i < 3 ? 1 : 2, menuIds: menus.slice(0, n) });
    });
    expect(day('d2', { momo: 1 }).prepState().remaining.momo).toBe(0);
    expect(day('d5', { kawa: 2 }).prepState().remaining.kawa).toBe(0);
    expect(day('d6', { momo: 3 }).prepState().remaining.momo).toBe(2);
  });

  it('첫 네기마를 직접 만들어 옮긴 다음에만 남은 한 개를 판으로 만든다', () => {
    const cook = day('d1', { negima: 1 });
    const orders = [order('first', 'negima', 'none', 2)];
    const { choices, reason } = cook.prepOptions(orders);
    expect(reason).toBe('learn-first');
    expect(cook.usePrepTray(choices[0], orders).ok).toBe(false);
    assemble(cook);
    expect(cook.usePrepTray(choices[0], orders).ok).toBe(false);
    cook.transferAssembly();
    const next = restore(cook, 'd1');
    expect(next.prepOptions(orders).choices[0]).toMatchObject({ needed: 1, seasoning: 'salt' });
    expect(next.usePrepTray(choices[0], orders).ok).toBe(true);
    expect(next.assemblyProgress()).toMatchObject({ complete: true, index: 5 });
    expect(next.selectAssemblySeasoning('tare').ok).toBe(false);
    expect(next.transferAssembly().ok).toBe(true);
    expect(next.waitingCount('negima', 'salt')).toBe(2);
    expect(next.prepState().remaining.negima).toBe(0);
  });

  it('접수한 순서대로 조립·쟁반·굽기·선반을 한 번씩만 빼고 양념을 구별한다', () => {
    const cook = day('d6', { momo: 2 });
    cook.selectRecipe('momo');
    cook.debugFillAssembly('momo');
    cook.debugFillAssembly('momo');
    cook.placeToGrill(0, 'momo');
    cook.beginFlip(0, 1);
    cook.clickIngredient('chicken');
    const orders = [
      order('late', 'momo', 'salt', 3, 2), order('early', 'momo', 'salt', 2),
      order('sauce', 'momo', 'tare'), order('hidden', 'momo', 'salt', 2, null),
      { ...order('lost', 'momo'), status: 'abandoned' }, order('other', 'negima'),
    ];
    const finished = [{ id: 'p1', menuId: 'momo', seasoning: 'salt' }];
    const { choices, reason } = cook.prepOptions(orders, finished);
    expect(choices.map(c => [c.orderId, c.needed])).toEqual([['sauce', 1], ['late', 1]]);
    expect(reason).toBe('assembly-in-progress');
    expect(cook.usePrepTray(choices[0], orders, finished).ok).toBe(false);
  });

  it('이탈·다른 메뉴·다른 양념·이미 채워진 주문은 다시 확인해 차단한다', () => {
    const cook = day('d3', { negima: 1 });
    const orders = [order('shared', 'negima', 'tare'), order('shared', 'negima', 'tare')];
    const { choices } = cook.prepOptions(orders);
    expect(choices).toHaveLength(1);
    const [choice] = choices;
    expect(cook.usePrepTray(choice, []).ok).toBe(false);
    expect(cook.usePrepTray({ ...choice, menuId: 'momo' }, orders).ok).toBe(false);
    expect(cook.usePrepTray({ ...choice, seasoning: 'salt' }, orders).ok).toBe(false);
    expect(cook.usePrepTray(choice, orders, [{ menuId: 'negima', seasoning: 'tare' }]).ok).toBe(false);
    expect(cook.prepState().remaining.negima).toBe(1);
  });

  it('타레는 직접 바른다. 이동 전 취소·복원·같은 입력 재시도에서 지급과 소비는 한 번이다', () => {
    let cook = day('d6', { kawa: 2 });
    cook.selectRecipe('kawa');
    const orders = [order('k', 'kawa', 'tare', 2)];
    const first = cook.prepOptions(orders).choices[0];
    expect(cook.usePrepTray(first, orders).ok).toBe(true);
    expect(cook.usePrepTray(first, orders).ok).toBe(false);
    expect(cook.selectAssemblySeasoning('salt').ok).toBe(false);
    expect(cook.transferAssembly().reason).toBe('tare-brush-required');
    cook.brushAssemblyTare(0.4);
    cook = restore(cook, 'd6');
    expect(cook.assemblyProgress().tareCoverage).toBe(0.4);
    expect(cook.cancelPrepTray(first.id).ok).toBe(true);
    expect(cook.cancelPrepTray(first.id).ok).toBe(false);
    expect(cook.usePrepTray(first, orders).ok).toBe(false);
    expect(cook.prepState().remaining.kawa).toBe(2);
    const use = () => cook.usePrepTray(cook.prepOptions(orders).choices[0], orders);
    const current = use();
    expect(cook.cancelPrepTray(first.id).ok).toBe(false);
    cook.brushAssemblyTare(1);
    expect(cook.transferAssembly().ok).toBe(true);
    cook = restore(cook, 'd6');
    expect(cook.cancelPrepTray(current.id).ok).toBe(false);
    expect(cook.prepState().ledger).toEqual([{ id: current.id, menuId: 'kawa', orderId: 'k', seasoning: 'tare', productId: cook.waitingProducts()[0].id }]);
    expect(cook.placeToGrill(100, 'kawa', 'tare').ok).toBe(true);
    expect(use().ok).toBe(true);
    expect(cook.prepState().remaining.kawa).toBe(0);
  });

  it('사용·도포·취소·쟁반 이동 저장 실패는 각각 직전 조립으로만 되돌린다', () => {
    const cook = day('d4', { negima: 2 });
    const orders = [order('a', 'negima', 'tare')];
    const choice = cook.prepOptions(orders).choices[0];
    const fail = change => {
      const before = cook.snapshot(100);
      expect(cook.savePrepChange(change, () => false).reason).toBe('save-failed');
      expect(cook.snapshot(100)).toEqual(before);
    };
    fail(() => cook.usePrepTray(choice, orders));
    cook.usePrepTray(choice, orders);
    fail(() => cook.brushAssemblyTare(1));
    fail(() => cook.cancelPrepTray(choice.id));
    cook.brushAssemblyTare(1);
    fail(cook.transferAssembly);
    expect(cook.savePrepChange(cook.transferAssembly, () => true).ok).toBe(true);
    expect(cook.prepState().ledger).toHaveLength(1);
  });

  it('구형 또는 다른 영업일 저장에는 초기 계획을 다시 지급하지 않는다', () => {
    const original = day('d5', { negima: 1 }).snapshot(0);
    const cook = day('d6', { negima: 1 });
    cook.restore(original, 5);
    expect(cook.prepState().remaining.negima).toBe(0);
    delete original.prepTrays;
    cook.restore(original, 5);
    expect(cook.prepState().remaining.negima).toBe(0);
  });
});
