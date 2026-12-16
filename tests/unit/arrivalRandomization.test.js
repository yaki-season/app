import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { randomizeBusinessDayRecord, randomizeBusinessDayRecordLegacy } from '../../src/domain/businessDay/randomizeBusinessDay.js';
import { createBusinessDayDefinition } from '../../src/domain/businessDay/d1BusinessDay.js';
import { STORY_GUESTS, storyGuestForCustomer } from '../../src/domain/businessDay/storyGuests.js';
import { RELATIONSHIP_GROUPS } from '../../src/domain/businessDay/relationshipGroups.js';
import { currentRandomizationVersion, loadBusinessDay } from '../../src/application/ports/businessDayDefinition.js';
import { loadD2BusinessDayDefinition } from '../../src/application/ports/d2BusinessDayDefinition.js';
import { loadD3BusinessDayDefinition } from '../../src/application/ports/d3BusinessDayDefinition.js';

const readDay = day => JSON.parse(readFileSync(new URL(`../../content/releases/${day}-business-day-domain.v1.json`, import.meta.url), 'utf8'));
const guests = record => record.waves.flatMap(wave => wave.customers);
const workload = record => ({
  ...record,
  waves: record.waves.map(wave => ({
    ...wave,
    customers: wave.customers.map(({ id, typeId, source, ...slot }) => slot),
  })),
});

describe('방문 인물만 바꾸는 난이도 보존 랜덤화', () => {
  for (const day of ['d2', 'd3', 'd4', 'd5', 'd6']) {
    it(`${day}: 200개 seed에서 난이도·동행·메뉴·인내심과 고유 인물을 보존한다`, () => {
      const original = readDay(day);
      const before = structuredClone(original);
      const firstGuests = new Set();
      const identities = guests(original).map(c => c.id).sort();
      for (let seed = 1; seed <= 200; seed += 1) {
        const rolled = randomizeBusinessDayRecord(original, { seed });
        expect(workload(rolled)).toEqual(workload(original));
        expect(guests(rolled).map(c => c.id).sort()).toEqual(identities);
        expect(new Set(guests(rolled).map(c => c.id)).size).toBe(identities.length);
        expect(() => createBusinessDayDefinition(rolled, { expectedId: day })).not.toThrow();
        expect(randomizeBusinessDayRecord(original, { seed })).toEqual(rolled);
        firstGuests.add(rolled.waves[0].customers[0].id);
      }
      expect(firstGuests.size).toBeGreaterThan(1);
      expect(original).toEqual(before);
    });
  }

  for (const [day, load] of [['d2', loadD2BusinessDayDefinition], ['d3', loadD3BusinessDayDefinition]]) {
    it(`${day}: 이전 저장은 이전 알고리즘의 손님·주문을 그대로 복원한다`, async () => {
      const record = readDay(day);
      const fetchImpl = async () => ({ ok: true, json: async () => structuredClone(record) });
      const old = await load({ fetchImpl, seed: 137, randomizationVersion: 1 });
      expect(old.ok).toBe(true);
      expect(old.definition).toEqual(createBusinessDayDefinition(randomizeBusinessDayRecordLegacy(record, { seed: 137 }), { expectedId: day }));
      const fresh = await load({ fetchImpl, seed: 137 });
      expect(fresh.ok).toBe(true);
      expect(workload(fresh.definition)).toEqual(workload(record));
    });
  }
});

describe('여섯째 날 이후의 단골 편성', () => {
  const original = readDay('d6');
  const fetchImpl = async () => ({ ok: true, json: async () => original });
  const load = options => loadBusinessDay({ dayId: 'd6', fetchImpl, seed: 137, ...options });

  it('일곱째 저녁부터 D6만 v5로 편성하고 저장된 v4의 방문 순서를 지킨다', async () => {
    expect(['d1', 'd2', 'd3', 'd4', 'd5', 'd6'].map(day => currentRandomizationVersion(day, 7)))
      .toEqual([2, 3, 4, 4, 4, 5]);
    expect(currentRandomizationVersion('d6', 6)).toBe(4);
    const sixth = await load({ serviceNumber: 6 });
    expect(guests(sixth.definition).map(c => c.id)).toEqual([
      'D6-SOLO-8', 'D6-OFFICE-SOTA', 'D6-OFFICE-FUMI', 'D6-OFFICE-NAGI', 'D6-EXTRA-3',
      'D6-OFFICE-5', 'D6-SOLO-6', 'D6-OFFICE-KATSU', 'D6-OFFICE-9', 'REGULAR_TSUKIOKA',
    ]);
    expect(await load({ serviceNumber: 7, randomizationVersion: 4 })).toEqual(sixth);
    const seventh = await load({ serviceNumber: 7 });
    expect(guests(seventh.definition).map(c => c.id)).toEqual([
      'D6-EXTRA-5', 'REGULAR_TSUKIOKA', 'D6-OFFICE-HAYATO', 'D6-OFFICE-AKANE', 'D6-OFFICE-FUMI',
      'D6-OFFICE-GENJI', 'D6-OFFICE-SOTA', 'D6-OFFICE-TORU', 'D6-OFFICE-KEI', 'D6-OFFICE-CHIYO',
    ]);
    expect(await load({ randomizationVersion: 5 })).toEqual(seventh);
    expect(await load({ serviceNumber: 8, seed: 138 })).not.toEqual(seventh);
  });

  it.each([5, 6])('v%i는 주문을 유지하고 단골 아홉 명과 엑스트라 한 명을 뽑아 중반에 인연을 가깝게 배치한다', async randomizationVersion => {
    const groups = Object.values(RELATIONSHIP_GROUPS)
      .filter(group => randomizationVersion === 5 || group !== RELATIONSHIP_GROUPS.stitches);
    const seen = new Set();
    const parties = new Set();
    const extras = new Set();
    for (let seed = 1; seed <= 100; seed += 1) {
      const { definition } = await load({ seed, randomizationVersion });
      expect(workload(definition)).toEqual(workload(original));
      const keys = guests(definition).map(c => storyGuestForCustomer(c.id)?.key);
      const regulars = keys.filter(Boolean);
      expect(regulars).toHaveLength(9);
      expect(new Set(regulars).size).toBe(9);
      regulars.forEach(key => seen.add(key));
      const extraId = guests(definition)[keys.indexOf(undefined)].id;
      expect(extraId).toMatch(/^D6-EXTRA-[1-6]$/);
      extras.add(extraId);
      parties.add(keys.slice(1, 3).sort().join(':'));
      const middle = keys.slice(1, -3);
      expect(groups.some(group => middle.some((key, i) =>
        group.includes(key) && middle.slice(i + 1, i + 3).some(other => group.includes(other))))).toBe(true);
    }
    expect(seen).toEqual(new Set(Object.keys(STORY_GUESTS)));
    expect(Object.values(RELATIONSHIP_GROUPS).flat().sort()).toEqual([...seen].sort());
    expect(extras.size).toBe(6);
    expect(parties.size).toBeGreaterThan(1);
    expect(original).toEqual(readDay('d6'));
  });

  it('v6는 두 연인이 같이 쉬거나 두 번째 입장 일행의 두 자리를 무작위 순서로 쓴다', async () => {
    const visits = new Set();
    for (let seed = 1; seed <= 100; seed += 1) {
      const { definition } = await load({ seed, randomizationVersion: 6 });
      const couple = guests(definition).filter(c => RELATIONSHIP_GROUPS.stitches.includes(storyGuestForCustomer(c.id)?.key));
      if (couple.length) {
        expect(couple).toEqual(definition.waves[1].customers);
        expect(couple.map(c => c.groupId)).toEqual(['D6-PAIR', 'D6-PAIR']);
      }
      visits.add(couple.map(c => storyGuestForCustomer(c.id).key).join(':'));
    }
    expect(visits).toEqual(new Set(['', 'akane:hayato', 'hayato:akane']));
  });
});
