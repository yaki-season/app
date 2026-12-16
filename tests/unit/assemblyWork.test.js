import { describe, expect, it, vi } from 'vitest';
import { SPECIALS } from '../../src/config/specials.js';
import { createD1CookStations } from '../../src/render/cookStations.js';
import { createIngredientPress } from '../../src/render/assemblyControls.js';

function complete(cook, id) {
  expect(cook.selectRecipe(id).ok).toBe(true);
  for (const ingredient of cook.currentRecipe()) expect(cook.clickIngredient(ingredient).ok).toBe(true);
}

describe('조각과 붓질을 이어 가는 조립대', () => {
  it('처음에는 한 조각씩, 익힌 부위는 누르는 동안만 반복한다', () => {
    vi.useFakeTimers();
    try {
      const cook = createD1CookStations();
      const press = createIngredientPress(cook, () => true, part => cook.clickIngredient(part).ok);
      cook.selectRecipe('momo');
      press.press('chicken');
      vi.advanceTimersByTime(2000);
      expect(cook.assemblyIndex()).toBe(1);
      expect(cook.removeIngredient().ok).toBe(true);
      complete(cook, 'momo');
      cook.transferAssembly();
      press.press('chicken');
      vi.advanceTimersByTime(500);
      press.stop();
      vi.advanceTimersByTime(2000);
      expect(cook.assemblyIndex()).toBe(2);
      press.press('chicken');
      vi.advanceTimersByTime(2000);
      expect(cook.assemblyProgress()).toMatchObject({ index: 5, complete: true, transferredCount: 1 });
      expect(cook.transferAssembly().ok).toBe(true);
      press.press('chicken');
      expect(cook.selectRecipe('shishito').ok).toBe(true);
      vi.advanceTimersByTime(2000);
      expect(cook.assemblyIndex()).toBe(1);
      expect(cook.clickIngredient('pepper').ok).toBe(true);
      expect(cook.selectRecipe('negima').ok).toBe(false);
      expect(cook.removeIngredient().ingredient).toBe('pepper');
      expect(cook.selectRecipe('negima').ok).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('전날 익힌 꼬치 중 오늘 파는 것만 재개와 초기화 뒤에도 기억한다', () => {
    const options = { recipes: { negima: ['leek'], momo: ['chicken'] } };
    const cook = createD1CookStations({ ...options, knownSkewers: ['momo', 'hatsu'] });
    const save = createD1CookStations(options).snapshot(0);
    expect(cook.restore(save, 10).ok).toBe(true);
    expect([...cook.learnedMenuIds()]).toEqual(['momo']);
    cook.reset();
    expect([...cook.learnedMenuIds()]).toEqual(['momo']);
  });

  it('오른쪽부터 칠한 뒤 재개해도 같은 칸은 한 번만 세고 조각을 빼면 칠도 지운다', () => {
    const source = createD1CookStations();
    complete(source, 'momo');
    source.selectAssemblySeasoning('tare');
    const right = [5, 6, 7, 8, 9];
    expect(source.brushAssemblyTare(right).coverage).toBe(.5);
    const cook = createD1CookStations();
    expect(cook.restore(source.snapshot(40), 100).ok).toBe(true);
    expect(cook.brushAssemblyTare([...right, -1, 10, 1.1]).coverage).toBe(.5);
    expect(cook.transferAssembly().ok).toBe(false);
    expect(cook.brushAssemblyTare([0, 1, 2, 3, 4])).toMatchObject({ ok: true, coverage: 1 });
    expect(cook.removeIngredient().ok).toBe(true);
    expect(cook.assemblyProgress()).toMatchObject({
      index: 4, complete: false, tareZones: [], tarePrepared: false, assembledCount: 0,
    });
    cook.clickIngredient('chicken');
    expect(cook.transferAssembly()).toMatchObject({ ok: true, seasoning: 'salt' });
    expect(cook.removeIngredient().ok).toBe(false);
    expect(cook.waitingCount('momo')).toBe(1);
  });

  it('실패한 선반 꼬치가 손질한 판을 막지 않고, 판은 개별 조각으로 빼지 못한다', () => {
    const cook = createD1CookStations({ dayId: 'd6', prepTrays: { momo: 1 } });
    cook.selectRecipe('momo');
    const order = [{ orderId: 'o1', acceptedAtMs: 1, status: 'accepted',
      lines: [{ menuId: 'momo', seasoning: 'salt', remaining: 1 }] }];
    const stock = ['Fail', { grade: 'Fail' }].map(quality => ({ menuId: 'momo', seasoning: 'salt', quality }));
    const [choice] = cook.prepOptions(order, stock).choices;
    expect(cook.usePrepTray(choice, order, stock).ok).toBe(true);
    expect(cook.removeIngredient().ok).toBe(false);
    expect(cook.cancelPrepTray(choice.id).ok).toBe(true);
    expect(cook.prepState().remaining.momo).toBe(1);
    expect(cook.prepOptions(order, [...stock, { ...stock[0], quality: 'Good' }]).choices).toEqual([]);
  });

  it.each(Object.values(SPECIALS))('$name 재료 순서와 허용 양념으로만 쟁반에 올린다', special => {
    const cook = createD1CookStations();
    complete(cook, special.id);
    expect(cook.assemblyIndex()).toBe(special.recipe.length);
    expect(cook.selectAssemblySeasoning('salt').ok).toBe(special.seasoning !== 'tare');
    if (special.seasoning === 'both') {
      expect(cook.transferAssembly().seasoning).toBe('salt');
      complete(cook, special.id);
    }
    expect(cook.selectAssemblySeasoning('tare').ok).toBe(special.seasoning !== 'salt');
    if (special.seasoning !== 'salt') {
      expect(cook.transferAssembly().ok).toBe(false);
      expect(cook.brushAssemblyTare([0, 1, 3, 4, 5, 6, 7, 8]).coverage).toBe(.8);
    }
    expect(cook.transferAssembly().ok).toBe(true);
    expect(cook.assemblyProgress().tareZones).toEqual([]);
    const next = createD1CookStations();
    expect(next.restore(cook.snapshot(500), 700).ok).toBe(true);
    expect(next.waitingCount(special.id)).toBe(special.seasoning === 'both' ? 2 : 1);
  });
});
