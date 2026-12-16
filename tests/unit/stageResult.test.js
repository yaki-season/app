import { describe, it, expect } from 'vitest';
import { stageResult } from '../../src/render/stageResult.js';

describe('영업 종료 장부', () => {
  it('항목별 기록이 없는 구형 저장에서는 총액과 명성만 옮긴다', () => {
    expect(stageResult(null, { reward: { balance: 41, reputation: 12 } })).toEqual({
      revenue: null, tip: null, earnings: 41, reputation: 12, signedReputation: '+12',
      orders: '—', eveningNote: '',
    });
  });

  it('당일 매출과 팁, 접수한 주문 중 완료 수, 손님 소식을 다시 읽는다', () => {
    const summary = {
      economy: { revenue: 91, tip: 20, total: 111, reputation: 30 },
      orders: { completed: 10, accepted: 10 }, eveningNote: '마지막 자리를 닦고 불을 낮췄다.',
    };
    expect(stageResult(null, { summary })).toEqual(stageResult(summary));
    expect(stageResult(summary)).toMatchObject({
      revenue: 91, tip: 20, earnings: 111, orders: '10 / 10', eveningNote: summary.eveningNote,
    });
  });

  it('수입과 완료 수가 0이거나 명성이 줄어도 다른 날 수치로 바꾸지 않는다', () => {
    expect(stageResult({ economy: { revenue: 0, tip: 0, total: 0, reputation: -3 }, orders: { completed: 0, accepted: 3 } },
      { reward: { balance: 200, reputation: 20 } })).toMatchObject({
      revenue: 0, tip: 0, earnings: 0, reputation: -3, signedReputation: '-3', orders: '0 / 3',
    });
    expect(stageResult({ economy: { total: 6, reputation: 0 }, orders: { completed: 1 } }))
      .toMatchObject({ earnings: 6, signedReputation: '+0', orders: '1' });
  });
});
