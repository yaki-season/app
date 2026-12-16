import { readFileSync } from 'node:fs';
import { streetReport, seasonAt, streetScene } from '../../src/domain/businessDay/streetSeasons.js';
import { randomizeReturningGuests } from '../../src/domain/businessDay/randomizeBusinessDay.js';
import { describe, expect, it } from 'vitest';
import { NIGHT_CASES } from '../../src/scenario/nightCases.js';
import { returningCustomerId, STORY_GUESTS } from '../../src/domain/businessDay/storyGuests.js';
import { beginIncident, chooseNightScene, decideIncident, extraPrep, nightEcho, settleNight } from '../../src/domain/businessDay/nightIncidents.js';
import { validateOpening } from '../../src/domain/businessDay/evening.js';

function counter(...keys) {
  const guests = keys.map(key => ({ id: returningCustomerId(key), phase: 'waiting', patienceMs: 30000, waitRemainingMs: 5000, orderId: key }));
  return {
    dayId: 'd6', phase: 'open', seatingSeed: 7,
    customers: Object.fromEntries(guests.map(g => [g.id, g])),
    seats: guests.map(g => ({ status: 'occupied', customerId: g.id })),
    encounters: keys.length > 1 ? [keys.sort().join(':')] : [],
    orders: Object.fromEntries(guests.map(g => [g.orderId, { status: 'accepted' }])), ledger: [],
  };
}

const evening = (serviceNumber, settlements = []) => ({ campaign: { serviceNumber, dayId: 'd6' }, economy: { settlements } });

describe('골목의 밤', () => {
  it('사건의 인물과 소식의 전달자가 실제 단골이고 후속 장면의 선행 사건이 있다', () => {
    const ids = new Set(NIGHT_CASES.map(scene => scene.id));
    expect(ids.size).toBe(NIGHT_CASES.length);
    expect(new Set(NIGHT_CASES.flatMap(scene => scene.members))).toEqual(new Set(Object.keys(STORY_GUESTS)));
    for (const scene of NIGHT_CASES) {
      if (scene.after) expect(ids.has(scene.after)).toBe(true);
      expect(scene.lines.every(([key]) => !key || key === 'aki' || scene.members.includes(key))).toBe(true);
      expect(scene.choices).toHaveLength(2);
      for (const option of scene.choices) expect(STORY_GUESTS[option.echo[0]]).toBeDefined();
    }
  });

  it('동석 없이 열리지 않고 맞교환이 실제로 성사된 뒤에만 준비 여유와 후일담을 남긴다', () => {
    const state = counter('sae', 'hayato');
    const today = evening(7);
    expect(chooseNightScene(today, { ...state, encounters: [] })).toBeNull();
    const scene = chooseNightScene(today, state);
    expect(scene.id).toBe('fox-supper');
    beginIncident(state, scene);
    expect(decideIncident(state, 0)).toBe(true);
    expect(decideIncident(state, 1)).toBe(false);
    const failed = {};
    settleNight(state, failed);
    expect(extraPrep(evening(8, [{ serviceNumber: 7, summary: failed }]))).toBe(false);
    state.orders.sae.status = 'completed';
    state.ledger.push({ type: 'sale', amount: 4, orderId: 'sae', customerId: returningCustomerId('sae'), menuId: 'momo' });
    const summary = { economy: { revenue: 4, total: 6 } };
    settleNight(state, summary);
    settleNight(state, summary);
    expect(summary.economy).toEqual({ revenue: 0, total: 2 });
    const history = [{ serviceNumber: 7, dayId: 'd6', summary }];
    const tomorrow = evening(8, history);
    expect(validateOpening({ dayId: 'd6', version: 5, id: 'morning', seed: 1, trays: { momo: 3 }, expected: null }, tomorrow)).toBe(true);
    expect(nightEcho(tomorrow, 'shun')).toBeNull();
    expect(extraPrep(evening(9, history))).toBe(false);
    expect(nightEcho(evening(9, history), 'shun').text).toBe(scene.choices[0].echo[1]);
    expect(chooseNightScene(evening(10, history), counter('shun', 'sae'))).toBeNull();
    expect(chooseNightScene(evening(11, history), counter('shun', 'sae')).id).toBe('night-delivery');
    expect(chooseNightScene(evening(11, history), counter('sae', 'hayato'))).toBeNull();
  });

  it('취한 손님에게 술만 있던 주문은 소금 모모로 바뀌고 지켜보기만 해도 원래 술을 다시 내지 않는다', () => {
    const state = counter('nagi');
    state.seatingSeed = 8;
    state.customers[returningCustomerId('nagi')].phase = 'thinking';
    state.orders.nagi = { status: 'unaccepted', lines: [{ menuId: 'highball', quantity: 1 }] };
    const scene = chooseNightScene(evening(7), state);
    beginIncident(state, scene);
    expect(decideIncident(state, -1)).toBe(true);
    expect(state.orders.nagi.lines).toEqual([{ menuId: 'momo', quantity: 1, seasoning: 'salt' }]);
  });
});

describe('사계절과 단골의 다음 저녁', () => {
  it('작년의 선택과 지켜보기를 각각 기억하고, 새해에 읽어도 옛 수첩의 대사는 바뀌지 않는다', () => {
    expect(seasonAt(6)).toBeNull();
    expect(seasonAt(30)).toMatchObject({ year: 1, season: '봄', day: 24 });
    expect(seasonAt(31)).toMatchObject({ year: 1, season: '여름', day: 1 });
    const table = counter('sae');
    const first = chooseNightScene(evening(10), table);
    for (const choice of [0, 1, -1]) {
      const last = [{ serviceNumber: 10, summary: { nightIncident: { id: first.id, choice } } }];
      expect(chooseNightScene(evening(30, last), table)).toBeNull();
      const next = chooseNightScene(evening(103, last), table);
      expect(next.year).toBe(2);
      expect(next.lines[0]).toEqual(first.memory[choice < 0 ? 2 : choice]);
      expect(streetScene(next.id).lines).toEqual(next.lines);
      expect(streetScene(first.id).lines).toEqual(first.lines);
    }
  });

  it('앞 장과의 간격 및 재회를 기다리고, 뜻을 존중하거나 직접 나서면 다른 손님이 찾아온다', () => {
    const record = JSON.parse(readFileSync(new URL('../../content/releases/d6-business-day-domain.v1.json', import.meta.url)));
    for (const choice of [0, 1, -1]) {
      const log = [];
      const add = (n, people, decision = 0) => {
        const state = counter(...people);
        const scene = chooseNightScene(evening(n, log), state);
        expect(scene.serialId).toBe('bookshop');
        beginIncident(state, scene);
        expect(decideIncident(state, decision)).toBe(true);
        const summary = { economy: { reputation: 0 } };
        settleNight(state, summary);
        log.push({ serviceNumber: n, summary });
      };
      add(14, ['daichi']);
      const pair = counter('daichi', 'genji');
      expect(chooseNightScene(evening(20, log), pair)?.serialId).toBeUndefined();
      expect(chooseNightScene(evening(21, log), { ...pair, encounters: [] })).toBeNull();
      add(21, ['daichi', 'genji']);
      add(29, ['daichi'], choice);
      const guest = choice === 0 ? 'shun' : 'chiyo';
      add(38, ['daichi', guest]);
      add(48, ['daichi']);
      const report = streetReport(evening(49, log));
      expect(report.visitor).toBe(guest);
      const next = randomizeReturningGuests(record, 73, { couple: true, streetVisitor: report.visitor });
      const customers = next.waves.flatMap(w => w.customers);
      expect(customers.find(c => c.id === returningCustomerId(guest)).order.id).toBe(report.appointment.orderId);
      expect(new Set(customers.map(c => c.id)).size).toBe(10);
      expect(customers.map(c => c.order)).toEqual(record.waves.flatMap(w => w.customers.map(c => c.order)));
    }
  });
});
