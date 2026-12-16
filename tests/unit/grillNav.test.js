import { describe, expect, it } from 'vitest';
import { createD1CookStations } from '../../src/render/cookStations.js';
import { grillNavStatus } from '../../src/render/grillNav.js';
import day5 from '../../content/releases/d5-business-day-domain.v1.json' with { type: 'json' };

function place(cook, now, menuId = 'negima') {
  cook.debugFillAssembly(menuId);
  expect(cook.placeToGrill(now).ok).toBe(true);
}
const labels = (cook, now) => cook.slotViews(now).map(slot => grillNavStatus(slot).text);

describe('실제 익힘 판정을 읽는 그릴 탭', () => {
  it.each([2, 3, 4, 5, 6])('%i칸에서 회수와 뒤집기, 새 꼬치 안내를 서로 바꾸지 않는다', slots => {
    const cook = createD1CookStations({ slots });
    place(cook, 0);
    cook.clickSlot(0, 8000);
    place(cook, 8300);
    for (let i = 2; i < slots; i++) place(cook, 16300);
    const others = Array(slots - 2).fill('앞면');
    expect(labels(cook, 16300)).toEqual(['회수', '뒤집기', ...others]);
    cook.clickSlot(0, 16300);
    cook.clickSlot(1, 16300);
    expect(labels(cook, 16400)).toEqual(['빈칸', '회전 중', ...others]);
    expect(labels(cook, 16600)).toEqual(['빈칸', '뒷면', ...others]);
  });

  it('토리카와는 전용 시간대로 위험과 탐을 알리고 양면 폐기 뒤 경고를 지운다', () => {
    const cook = createD1CookStations();
    cook.setMenuThresholds('kawa', day5.stationProcesses.grill.items.kawa.faceThresholdsSec);
    place(cook, 0, 'momo');
    place(cook, 0, 'kawa');
    expect(labels(cook, 8000)).toEqual(['뒤집기', '앞면']);
    expect(labels(cook, 10000)).toEqual(['뒤집기', '뒤집기']);
    expect(labels(cook, 14000)).toEqual(['뒤집기', '위험·뒤집기']);
    expect(labels(cook, 18000)).toEqual(['위험·뒤집기', '탐·뒤집기']);
    cook.clickSlot(0, 18000);
    cook.clickSlot(1, 18000);
    expect(labels(cook, 18300)).toEqual(['뒷면', '앞면 탐']);
    expect(labels(cook, 28300)).toEqual(['위험·회수', '탐·회수']);
    cook.tickBurn(36300);
    expect(labels(cook, 36300)).toEqual(['위험·회수', '빈칸']);
  });

  it('일시정지와 저장 후 복귀 동안 별도 시계를 진행하지 않는다', () => {
    const cook = createD1CookStations();
    place(cook, 0);
    cook.pause(7500);
    expect(labels(cook, 60000)[0]).toBe('앞면');
    cook.resume(60000);
    expect(labels(cook, 60500)[0]).toBe('뒤집기');
    cook.clickSlot(0, 60500);
    const restored = createD1CookStations();
    expect(restored.restore(cook.snapshot(60600), 0).ok).toBe(true);
    expect(labels(restored, 0)[0]).toBe('회전 중');
    expect(labels(restored, 300)[0]).toBe('뒷면');
    expect(labels(restored, 8300)[0]).toBe('회수');
  });
});
