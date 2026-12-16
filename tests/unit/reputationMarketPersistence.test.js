import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { openingVersion, validateOpening } from '../../src/domain/businessDay/evening.js';
import { coupleStage } from '../../src/domain/businessDay/relationshipGroups.js';
import { CampaignRuntime } from '../../src/application/campaign/campaignRuntime.js';
import { createS0D3CampaignDefinition, S0_D3_CONTENT_VERSION } from '../../src/scenario/s0-d3-campaign.js';
const config = JSON.parse(readFileSync(new URL('../../content/progression/grill-slots.json', import.meta.url), 'utf8'));

function harness() {
  const writes = [];
  let release;
  const repository = { saveCheckpoint: request => {
    writes.push(request);
    return new Promise(resolve => { release = resolve; });
  } };
  const runtime = new CampaignRuntime({ definition: createS0D3CampaignDefinition(), saveRepository: repository });
  runtime.startNewCampaign({ campaignId: 'market-concurrency', contentVersion: S0_D3_CONTENT_VERSION, seed: 42 });
  runtime.finishPrologue();
  runtime.state.economy.reputation = 90;
  return { runtime, writes, release: value => release(value) };
}
describe('마켓과 영업 시작의 단일 저장 경계', () => {
  it.each(['claim', 'start'])('%s 저장 중 중복 설치와 영업 시작을 모두 차단한다', operation => {
    return (async () => {
      const h = harness();
      const pending = operation === 'claim' ? h.runtime.claimGrillSlots(config, 3) : h.runtime.startDay();
      expect(h.runtime.getState().progression.claimedGrillSlots).toBe(2);
      expect((await h.runtime.claimGrillSlots(config, 3)).ok).toBe(false);
      expect((await h.runtime.startDay()).ok).toBe(false);
      expect(h.writes).toHaveLength(1);
      h.release({ ok: true, value: {} });
      expect((await pending).ok).toBe(true);
      expect(h.runtime.getState().progression.claimedGrillSlots).toBe(operation === 'claim' ? 3 : 2);
      expect(h.runtime.getState().campaign.phase).toBe(operation === 'claim' ? 'pre-open' : 'business');
    })();
  });
  it('실패 뒤 잠금이 해제되며 설치할 상품은 다음 한 단계 그대로이다', async () => {
    const h = harness();
    const pending = h.runtime.claimGrillSlots(config, 3);
    h.release({ ok: false, error: { message: 'quota' } });
    expect((await pending).ok).toBe(false);
    expect(h.runtime.getState().progression.claimedGrillSlots).toBe(2);
    const retry = h.runtime.claimGrillSlots(config, 3);
    expect(h.writes).toHaveLength(2);
    h.release({ ok: true, value: {} });
    expect((await retry).applied).toBe(true);
    expect(h.runtime.getState().economy.reputation).toBe(90);
  });
});

it('개점 저장은 당일 편성과 해금된 손질 한도만 허용하고 저장에 실패하면 다시 준비할 수 있다', async () => {
  const { runtime, writes, release } = harness();
  const plan = { dayId: 'd1', id: 'first', seed: null, version: 2, trays: { negima: 1 }, expected: null };
  for (const bad of [{ trays: { negima: 2 } }, { trays: { momo: 1 } }, { dayId: 'd2' },
    { seed: 1 }, { version: 4 }, { expected: 'ren' }]) {
    expect((await runtime.startDay({ ...plan, ...bad })).ok).toBe(false);
  }
  expect(writes).toHaveLength(0);
  const failed = runtime.startDay(plan);
  release({ ok: false, error: { message: 'quota' } });
  expect((await failed).ok).toBe(false);
  expect(runtime.getState().openingPlan).toBeUndefined();
  const retry = runtime.startDay(plan);
  release({ ok: true, value: {} });
  expect((await retry).ok).toBe(true);
  expect(runtime.getState().openingPlan).toEqual(plan);
  expect((await runtime.startDay(plan)).ok).toBe(false);
  expect(writes).toHaveLength(2);
});

it('구 장부의 교제와 결혼은 유지하고 이전에 시작한 영업은 그대로 이어 간다', () => {
  const encounters = ['akane:hayato', 'akane:hayato'];
  const met = day => ({ dayId: 'd6', serviceNumber: day, summary: { encounters } });
  const settlements = [met(7), met(8), met(9), met(9)];
  const state = { campaign: { dayId: 'd6', serviceNumber: 10 }, economy: { settlements } };
  const plan = { dayId: 'd6', id: 'evening', seed: 3, version: 5, trays: {}, expected: null };
  expect(coupleStage(state)).toBeNull();
  expect(openingVersion('d6', state)).toBe(5);
  expect(validateOpening({ ...plan, version: 6 }, state)).toBe(false);
  settlements.push(met(10));
  state.campaign.serviceNumber++;
  expect(coupleStage(state)).toBe('dating');
  expect(openingVersion('d6', state)).toBe(6);
  expect(validateOpening({ ...plan, version: 6 }, state)).toBe(true);
  expect(validateOpening(plan, state)).toBe(false);
  expect(validateOpening(plan, { ...state, openingPlan: plan })).toBe(true);
  settlements.push(...[11, 12, 13, 14, 15].map(met));
  state.campaign.serviceNumber = 16;
  expect(coupleStage(state)).toBe('married');
  expect(openingVersion('d6', state)).toBe(6);
});

it('새 장부의 교제와 결혼은 만남 횟수만으로 앞당기지 않고 해당 장이 열린 뒤 반영한다', () => {
  const settlements = [];
  const state = { campaign: { dayId: 'd6', serviceNumber: 7 }, economy: { settlements } };
  const settleThrough = end => {
    while (state.campaign.serviceNumber <= end) {
      const serviceNumber = state.campaign.serviceNumber++;
      const encounters = serviceNumber === 61 ? [] : ['akane:hayato'];
      settlements.push({ dayId: 'd6', serviceNumber, summary: { encounters, alleyVersion: 1 } });
    }
  };
  settleThrough(15);
  expect(coupleStage(state)).toBeNull();
  expect(openingVersion('d6', state)).toBe(5);
  settleThrough(16);
  expect(coupleStage(state)).toBe('dating');
  expect(openingVersion('d6', state)).toBe(6);
  settleThrough(61);
  expect(coupleStage(state)).toBe('dating');
  settleThrough(62);
  expect(coupleStage(state)).toBe('married');
  expect(openingVersion('d6', state)).toBe(6);
});
