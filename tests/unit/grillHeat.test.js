import { describe, expect, it } from 'vitest';
import { createD1CookStations } from '../../src/render/cookStations.js';
import { urgentGrillSlot } from '../../src/render/grillHeat.js';
import { grillCraftCopy } from '../../src/render/grillCraft.js';
import { grillNavStatus } from '../../src/render/grillNav.js';

function station() {
  const tail = { perfect: 10, over: 14, burnt: 18 };
  return createD1CookStations({
    recipes: { negima: ['chicken'], kawa: ['skin'], seseri: ['neck'], bonjiri: ['tail'], hatsu: ['heart'], tebasaki_garlic: ['wing'] },
    thresholdsByMenu: { seseri: { perfect: 4, over: 7, burnt: 10 }, bonjiri: tail, kawa: tail },
    finishByMenu: { hatsu: '시치미', tebasaki_garlic: '흑후추' },
  });
}

function place(cook, menuId, now = 0) {
  const seasoning = menuId === 'hatsu' ? 'tare' : 'salt';
  cook.debugFillAssembly(menuId, seasoning);
  expect(cook.placeToGrill(now, menuId, seasoning).ok).toBe(true);
}

describe('한 칸씩 불을 조절하는 숯불', () => {
  it('짧게 나누어 익혀도 판정 경계와 직전의 결과는 한 번에 익힐 때와 같다', () => {
    const cook = station();
    place(cook, 'negima');
    let t = 100;
    for (const [boundary, before, after] of [[8000, 'under', 'perfect'], [16000, 'perfect', 'over'], [21000, 'over', 'burnt']]) {
      for (; t < boundary; t += 100) cook.slotViews(t);
      expect(cook.slotViews(boundary - 0.001)[0].frontDoneness).toBe(before);
      expect(cook.slotViews(boundary)[0].frontDoneness).toBe(after);
    }
    const tail = station();
    place(tail, 'bonjiri');
    tail.clickSlot(0, 10000);
    tail.clickSlot(0, 20300);
    for (let t = 20400; t < 21300; t += 100) tail.slotViews(t);
    expect(tail.clickSlot(0, 21300).quality.grade).toBe('Perfect');
  });

  it('불판에 올린 타레 특선 저장은 양념을 실제로 마친 경우에만 복구한다', () => {
    const cook = station();
    place(cook, 'hatsu');
    const saved = cook.snapshot(1000);
    for (const invalid of [{ tarePrepared: false }, { tareCoverage: 0.7 }, { tareCoverage: '1' }, { seasoning: 'salt' }]) {
      expect(station().restore({ ...saved, grill: [{ ...saved.grill[0], ...invalid }] }, 0).ok).toBe(false);
    }
    expect(station().restore(saved, 0).ok).toBe(true);
  });

  it('바꾸기 전의 불로 먼저 익히고 보온·회전·정지·새로고침 시간을 제외한다', () => {
    const cook = station();
    place(cook, 'negima');
    place(cook, 'kawa');
    cook.setSlotHeat(0, 'high', 2000);
    cook.setSlotHeat(1, 'low', 2000);
    expect(cook.slotViews(6000).map(s => s.frontElapsedSec)).toEqual([8, 4]);
    cook.clickSlot(0, 6000);
    cook.setSlotHeat(1, 'warm', 6000);
    cook.pause(6150);
    expect(cook.setSlotHeat(0, 'low', 50000).reason).toBe('paused');
    const restored = station();
    expect(restored.restore(cook.snapshot(60000), 0).ok).toBe(true);
    expect(restored.slotViews(149)[0].flipping).toBe(true);
    expect(restored.slotViews(1150)[0]).toMatchObject({ frontElapsedSec: 8, backElapsedSec: 1.5, heat: 'high' });
    expect(restored.slotViews(1150)[1]).toMatchObject({ heat: 'warm', frontElapsedSec: 4, warmRemainingMs: 4700 });
    restored.pause(1150);
    restored.resume(51150);
    expect(restored.slotViews(57850)[1]).toMatchObject({ heat: 'low', frontElapsedSec: 5, warmRemainingMs: 0 });
    expect(restored.setSlotHeat(1, 'warm', 57850).reason).toBe('warm-used');
  });

  it('각 칸의 실제 화력과 부위로 과다 직전 한 칸을 고르고 기름 불길을 끈다', () => {
    const cook = station();
    place(cook, 'negima');
    place(cook, 'kawa', 1700);
    const views = cook.slotViews(14100);
    expect(urgentGrillSlot(views)).toBe(1);
    expect(views.map(s => s.flare)).toEqual([false, true]);
    cook.setSlotHeat(1, 'low', 14100);
    expect(urgentGrillSlot(cook.slotViews(14100))).toBe(0);
    expect(cook.slotViews(14100)[1].flare).toBe(false);
    cook.setSlotHeat(0, 'warm', 21500);
    expect(cook.slotViews(23000)[0].frontDoneness).toBe('burnt');
  });

  it.each([[4000, 'Perfect'], [7000, 'Good'], [10000, 'Fail']])('세세리 첫 접촉 %i ms의 결과를 두 번째 왕복까지 보존한다', (first, grade) => {
    const cook = station();
    place(cook, 'seseri');
    expect(cook.clickSlot(0, 3999).reason).toBe('not-ready');
    expect(cook.clickSlot(0, first).flipped).toBe(true);
    expect(cook.clickSlot(0, first + 4300).flipped).toBe(true);
    const restored = station();
    expect(restored.restore(cook.snapshot(first + 4400), 0).ok).toBe(true);
    expect(restored.slotViews(4200)[0]).toMatchObject({ contactNumber: 3, nextAction: 'flip' });
    expect(restored.clickSlot(0, 4200).flipped).toBe(true);
    expect(restored.clickSlot(0, 8499).reason).toBe('not-ready');
    expect(restored.clickSlot(0, 8500).quality.grade).toBe(grade);
  });

  it.each([[1000, 'Perfect'], [3000, 'Good'], [5000, 'Fail']])('본지리 기름을 빼고 %i ms 더 구워야 마무리가 판정된다', (last, grade) => {
    const cook = station();
    place(cook, 'bonjiri');
    cook.clickSlot(0, 10000);
    const view = cook.slotViews(20300)[0];
    expect(grillNavStatus(view).text).toBe('기름 빼기');
    expect(cook.clickSlot(0, 20300)).toMatchObject({ drained: true });
    expect(grillCraftCopy(cook.slotViews(20400)[0]).action).toContain('바삭');
    expect(cook.clickSlot(0, 21299).reason).toBe('not-ready');
    const restored = station();
    expect(restored.restore(cook.snapshot(21299), 0).ok).toBe(true);
    expect(restored.clickSlot(0, last - 999).quality.grade).toBe(grade);
  });

  it('고명은 빈 칸을 재사용해도 접시에 남고 복원 뒤 딱 한 번만 얹을 수 있다', () => {
    const cook = station();
    place(cook, 'hatsu');
    cook.clickSlot(0, 8000);
    const { id, needsFinish, retrieved } = cook.clickSlot(0, 16300);
    expect(needsFinish).toBe(true);
    expect(retrieved).toBeFalsy();
    expect(cook.slotViews(16300)[0].status).toBe('empty');
    place(cook, 'tebasaki_garlic', 16300);
    cook.clickSlot(0, 24300);
    expect(cook.clickSlot(0, 32600)).toMatchObject({ retrieved: true, finish: '흑후추' });
    const saved = cook.snapshot(32600);
    const restored = station();
    expect(restored.restore(saved, 0).ok).toBe(true);
    expect(restored.finishProduct(id)).toMatchObject({ retrieved: true, finish: '시치미', seasoning: 'tare' });
    expect(restored.finishProduct(id).ok).toBe(false);
    saved.pendingFinishes.push(saved.pendingFinishes[0]);
    expect(restored.restore(saved, 0).ok).toBe(false);
  });

  it('예전 저장은 기본불로 이어 가고 잘못된 시간·화력·마무리는 거부한다', () => {
    const cook = station();
    place(cook, 'negima');
    const saved = cook.snapshot(8000);
    const slot = saved.grill[0];
    delete slot.heat;
    delete slot.warming;
    delete slot.warmRemainingMs;
    delete saved.pendingFinishes;
    expect(cook.restore(saved, 0).ok).toBe(true);
    expect(cook.slotViews(0)[0].heat).toBe('normal');
    for (const invalid of [{ elapsedSec: { front: -1, back: 0 } }, { heat: 'hot' }, { warmRemainingMs: 6600 }, { crispSec: 2 }]) {
      expect(cook.restore({ ...saved, grill: [{ ...slot, ...invalid }] }, 0).ok).toBe(false);
    }
  });
});
