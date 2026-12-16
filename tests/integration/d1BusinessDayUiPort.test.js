import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_PHASE,
  CampaignRuntime,
  CampaignSaveRepository,
  D1BusinessDayRuntime,
  D1BusinessDayUiPort,
  D1_UI_ERROR_CODE,
  D1_UI_INTENT,
  D1_SETTLEMENT_STEPS,
  MemoryStorageAdapter,
  assertEarlyCampaignDefinition,
  createCampaignDefinition,
  createD1BusinessDayDefinition,
  validateCampaignState,
} from '../../src/campaign-runtime.js';
import { buildSeatStates } from '../../src/render/customerAdapter.js';
import { canServeD1MenuToSeat } from '../../src/application/businessDay/d1BusinessDayUiPort.js';

const campaignRecords = JSON.parse(readFileSync(fileURLToPath(
  new URL('../fixtures/campaign/s0-d5-preview.json', import.meta.url),
), 'utf8'));
const d1Record = JSON.parse(readFileSync(fileURLToPath(
  new URL('../fixtures/business-days/d1-full-day.json', import.meta.url),
), 'utf8'));
const campaignDefinition = assertEarlyCampaignDefinition(createCampaignDefinition(campaignRecords));
const d1Definition = createD1BusinessDayDefinition(d1Record);

function harness(preparedDock) {
  const storage = new MemoryStorageAdapter();
  let tick = 0;
  const repository = new CampaignSaveRepository({
    storage,
    clock: () => new Date(Date.UTC(2026, 6, 30, 3, tick++)),
    validatePayload: (payload) => validateCampaignState(payload, campaignDefinition),
    acceptsContentVersion: (version) => version === 'content-s0-d3-r1',
  });
  const campaign = new CampaignRuntime({
    definition: campaignDefinition,
    saveRepository: repository,
  });
  campaign.startNewCampaign({
    campaignId: 'd1-ui-port',
    contentVersion: 'content-s0-d3-r1',
    seed: 77,
  });
  campaign.finishPrologue();
  const runtime = new D1BusinessDayRuntime({
    definition: d1Definition,
    campaignRuntime: campaign,
    preparedDock,
  });
  return {
    storage,
    repository,
    campaign,
    port: new D1BusinessDayUiPort({ runtime, definition: d1Definition }),
  };
}

function dispatch(port, intentId, type, fields = {}) {
  return port.dispatch({ intentId, type, ...fields });
}

function advanceTo(port, elapsedMs) {
  const current = port.getViewModel().clock.elapsedMs;
  port.advance(Math.max(0, elapsedMs - current));
}

function accept(port, orderId) {
  return dispatch(port, `accept:${orderId}`, D1_UI_INTENT.ACCEPT_ORDER, { orderId });
}

function serve(port, customerId, menu, index) {
  return dispatch(port, `serve:${customerId}:${menu}:${index}`, D1_UI_INTENT.SERVE_ITEM, {
    customerId,
    menu,
    quality: 'perfect',
  });
}

function cleanupAll(port, prefix) {
  port.getViewModel().seats
    .filter((seat) => seat.cleanupNeeded)
    .forEach((seat) => dispatch(port, `${prefix}:${seat.seatId}`, D1_UI_INTENT.BEGIN_CLEANUP, {
      seatId: seat.seatId,
    }));
  port.advance(3_000);
}

function finishAllOrders(port) {
  port.advance(6_000);
  accept(port, 'D1-ORDER-001');
  serve(port, 'REGULAR_TSUKIOKA', '생맥주', 1);
  serve(port, 'REGULAR_TSUKIOKA', '네기마', 1);
  serve(port, 'REGULAR_TSUKIOKA', '네기마', 2);
  serve(port, 'REGULAR_TSUKIOKA', '네기마', 3);
  port.advance(16_000);
  cleanupAll(port, 'cleanup:tsukioka');

  advanceTo(port, 100_000);
  port.advance(6_000);
  accept(port, 'D1-ORDER-002-A');
  accept(port, 'D1-ORDER-002-B');
  serve(port, 'D1-OFFICE-A', '생맥주', 1);
  serve(port, 'D1-OFFICE-A', '네기마', 1);
  serve(port, 'D1-OFFICE-B', '생맥주', 1);
  serve(port, 'D1-OFFICE-B', '네기마', 1);
  port.advance(16_000);
  cleanupAll(port, 'cleanup:office');

  advanceTo(port, 220_000);
  port.advance(6_000);
  accept(port, 'D1-ORDER-003');
  serve(port, 'D1-SOLO-A', '네기마', 1);
  port.advance(16_000);
  cleanupAll(port, 'cleanup:solo');
}

async function preparedOrder(menuId, qualities) {
  const stock = qualities.map((quality, index) => ({ id: `p${index + 1}`, menuId, quality }));
  const dock = {
    selectedId: () => stock.at(-1)?.id,
    items: () => stock,
    consumeIds(ids) {
      return ids.map(id => stock.splice(stock.findIndex(item => item.id === id), 1)[0]);
    },
  };
  const { port } = harness(dock);
  await port.start();
  port.advance(6_000);
  const { seatId, customerId, orderId } = port.getViewModel().seats.find(seat => seat.canOrder);
  accept(port, orderId);
  const provide = (intentId, productIds, fields = {}) => dispatch(port, intentId, D1_UI_INTENT.SERVE_ITEM, {
    seatId, customerId, orderId, productIds, ...fields,
  });
  return { port, stock, provide };
}

describe('D1 영업일 UI port 경계 통합', () => {
  it('마지막 잔만 실물 품질로 팔고 복원 후 같은 ID를 다시 받지 않는다', async () => {
    const { port, stock, provide } = await preparedOrder('beer', ['Fail', 'Perfect', 'Perfect']);
    expect(provide('stale', ['p3'], { orderId: 'other' }).error.reason).toBe('target-changed');
    expect(provide('forged', ['p2']).ok).toBe(false);
    const result = provide('last', ['p3'], { quality: 'Fail', menuId: 'negima' });
    expect(result).toMatchObject({
      appliedProductIds: ['p3'], remaining: 2,
      receipts: [{ productId: 'p3', sequence: 1, menuId: 'beer', quality: 'Perfect' }],
    });
    expect(stock.map(item => item.id)).toEqual(['p1', 'p2']);
    expect(provide('last', ['p3'])).toMatchObject({ duplicate: true, appliedProductIds: [] });
    const saved = port.runtime.getState();
    expect(saved.ledger).toMatchObject([{ productId: 'p3', type: 'sale', sequence: 1, amount: 6 }]);
    expect(port.runtime.restore(saved).ok).toBe(true);
    stock.push({ id: 'p3', menuId: 'negima', quality: 'Good' });
    expect(provide('retry', ['p3']).error.reason).toBe('product-unavailable');
    expect(port.getViewModel().serviceHistory).toEqual(result.receipts);
  });

  it('잘못된 묶음은 전부 보존하고 Fail로 중단되면 해당 한 개만 차감한다', async () => {
    const { port, stock, provide } = await preparedOrder('negima', ['Good', 'Fail', 'Fail']);
    expect(provide('mixed', ['p3', 'p1']).ok).toBe(false);
    expect(provide('missing', ['p3', 'missing']).ok).toBe(false);
    expect(stock).toHaveLength(3);
    expect(provide('batch', ['p3', 'p2'])).toMatchObject({
      appliedProductIds: ['p3'], endReason: 'fail-quality', left: true, partial: false,
    });
    expect(provide('batch', ['p3', 'p2']).duplicate).toBe(true);
    expect(stock.map(item => item.id)).toEqual(['p1', 'p2']);
    expect(port.runtime.getState().ledger).toMatchObject([
      { type: 'sale', productId: 'p3', amount: 1 }, { type: 'reputation', amount: -1 },
    ]);
  });

  it('두 개를 선택 순서대로 판매한 뒤 남은 한 잔과 만료가 겹치면 이탈이 우선이다', async () => {
    const { port, stock, provide } = await preparedOrder('negima', ['Perfect', 'Perfect']);
    port.advance(25_000);
    const batch = provide('batch', ['p2', 'p1']);
    expect(batch.appliedProductIds).toEqual(['p2', 'p1']);
    expect(batch.receipts.map(item => item.remaining)).toEqual([2, 1]);
    stock.push({ id: 'p3', menuId: 'beer', quality: 'Perfect' });
    const { waitRemainingMs } = port.runtime.getState().customers.REGULAR_TSUKIOKA;
    expect(waitRemainingMs).toBe(95_000);
    port.advance(waitRemainingMs);
    expect(provide('late', ['p3'])).toMatchObject({
      ok: false, endReason: 'patience', appliedProductIds: [],
    });
    expect(stock).toHaveLength(1);
    expect(port.getViewModel().serviceHistory.map(item => item.endReason)).toEqual([null, null, 'patience']);
    expect(port.runtime.getState().ledger.map(entry => entry.amount)).toEqual([3, 3, -1]);
  });

  it('도메인 좌석·주문·오류를 기존 6석 렌더 계약에 맞는 안정 view로 투영한다', async () => {
    const { port } = harness();
    expect(port.getViewModel()).toMatchObject({
      ready: false,
      suggestedScreenId: 'SCR-DAY-PREP',
      error: { code: D1_UI_ERROR_CODE.NOT_STARTED },
    });
    expect((await port.start({ runId: 'd1-ui-port:run-1' })).ok).toBe(true);
    expect(port.getViewModel().seats.map((seat) => seat.seatId)).toEqual(d1Definition.seatIds);

    port.advance(6_000);
    const ordering = port.getViewModel().seats.find((seat) => seat.customerId === 'REGULAR_TSUKIOKA');
    expect(ordering).toMatchObject({
      phase: 'ordering',
      canOrder: true,
      orderLabel: '',
      remainingItems: [],
    });
    expect(buildSeatStates(port.getViewModel().seats).find(
      (seat) => seat.seatId === ordering.seatId,
    )).toMatchObject({
      occupied: true,
      orderLabel: '',
    });

    expect(dispatch(port, 'accept:seat', D1_UI_INTENT.ACCEPT_ORDER, {
      seatId: ordering.seatId,
    })).toMatchObject({ ok: true, applied: true });
    const acceptedSeat = port.getViewModel().seats.find((seat) => seat.seatId === ordering.seatId);
    expect(acceptedSeat).toMatchObject({
      orderLabel: '생맥주 · 네기마 0/2',
      remainingOrderLabel: '생맥주 1개 · 네기마 2개',
      remainingItems: [
        { menuId: 'beer', menuLabel: '생맥주', remaining: 1 },
        { menuId: 'negima', menuLabel: '네기마', remaining: 2 },
      ],
    });
    expect(canServeD1MenuToSeat(acceptedSeat, '네기마')).toBe(true);
    expect(canServeD1MenuToSeat(acceptedSeat, '생맥주')).toBe(true);
    expect(canServeD1MenuToSeat(acceptedSeat, '없는 메뉴')).toBe(false);
    const negimaFirst = dispatch(port, 'serve:negima-first', D1_UI_INTENT.SERVE_ITEM, {
      seatId: ordering.seatId,
      menu: '네기마',
      quality: 'Perfect',
    });
    expect(negimaFirst).toMatchObject({ ok: true, partial: true, remaining: 2 });

    const served = dispatch(port, 'serve:beer', D1_UI_INTENT.SERVE_ITEM, {
      seatId: ordering.seatId,
      menu: '생맥주',
      quality: 'perfect',
    });
    const duplicate = dispatch(port, 'serve:beer', D1_UI_INTENT.SERVE_ITEM, {
      seatId: ordering.seatId,
      menu: '생맥주',
      quality: 'perfect',
    });
    expect(served).toMatchObject({ ok: true, partial: true, remaining: 1 });
    expect(duplicate).toMatchObject({ ok: true, applied: false, duplicate: true });
    expect(port.getViewModel().orders[0].lines[0]).toMatchObject({
      menuId: 'beer',
      served: 1,
      remaining: 0,
    });
    expect(port.getViewModel().orders[0].lines[1]).toMatchObject({
      menuId: 'negima',
      served: 1,
      remaining: 1,
    });
    expect(port.getViewModel().seats.find(
      (seat) => seat.seatId === ordering.seatId,
    )).toMatchObject({
      remainingOrderLabel: '네기마 1개',
      remainingItems: [{ menuId: 'negima', menuLabel: '네기마', remaining: 1 }],
    });
    expect(port.dispatch({
      type: D1_UI_INTENT.PAUSE,
    })).toMatchObject({
      ok: false,
      error: { code: D1_UI_ERROR_CODE.INVALID_INTENT },
    });
  });

  it('먼저 접수한 주문 대신 화면에서 선택한 늦은 손님의 일치 메뉴를 먼저 제공한다', async () => {
    const { port } = harness();
    await port.start({ runId: 'd1-ui-port:selected-customer' });
    port.advance(6_000);
    accept(port, 'D1-ORDER-001');
    serve(port, 'REGULAR_TSUKIOKA', '네기마', 1);
    serve(port, 'REGULAR_TSUKIOKA', '네기마', 2);
    serve(port, 'REGULAR_TSUKIOKA', '네기마', 3);
    serve(port, 'REGULAR_TSUKIOKA', '생맥주', 1);

    advanceTo(port, 100_000);
    port.advance(6_000);
    expect(port.getViewModel().seats
      .filter((seat) => seat.customerId?.startsWith('D1-OFFICE')))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ groupId: 'D1-GROUP-OFFICE' }),
        expect.objectContaining({ groupId: 'D1-GROUP-OFFICE' }),
      ]));
    accept(port, 'D1-ORDER-002-A');
    accept(port, 'D1-ORDER-002-B');
    const provided = serve(port, 'D1-OFFICE-B', '네기마', 1);

    expect(provided).toMatchObject({ ok: true, applied: true, partial: true, remaining: 1 });
    const view = port.getViewModel();
    expect(view.orders.find((order) => order.customerId === 'D1-OFFICE-A').lines)
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ served: 0 }),
      ]));
    expect(view.orders.find((order) => order.customerId === 'D1-OFFICE-B').lines
      .find((line) => line.menuId === 'negima')).toMatchObject({ served: 1, remaining: 0 });
  });

  it('화면 독립 intent만으로 마감·5단계 정산·D2 저장 복구까지 이어진다', async () => {
    const { port, repository } = harness();
    await port.start({ runId: 'd1-ui-port:run-2' });
    finishAllOrders(port);
    advanceTo(port, 420_000);

    expect(port.getViewModel()).toMatchObject({
      phase: 'charcoal-down',
      suggestedScreenId: 'SCR-POST-CLOSING',
      clock: { label: '22:45', dayOffset: 0 },
      closing: {
        unfinishedCustomerCount: 0,
        unfinishedOrderCount: 0,
        cleanupSeatCount: 0,
        canLowerCharcoal: true,
      },
    });
    expect(dispatch(port, 'charcoal', D1_UI_INTENT.LOWER_CHARCOAL, {
      disposedPreparedItems: 2,
    })).toMatchObject({ ok: true });
    expect(port.getViewModel()).toMatchObject({
      phase: 'settlement',
      suggestedScreenId: 'SCR-POST-SETTLEMENT',
      settlement: {
        nextStepId: D1_SETTLEMENT_STEPS[0],
        ready: false,
        summary: {
          customers: { visited: 4, lost: 0, cleanedSeats: 4 },
          economy: { total: 41, reputation: 12 },
        },
      },
    });

    D1_SETTLEMENT_STEPS.forEach((stepId, index) => {
      expect(dispatch(
        port,
        `settlement:${index}`,
        D1_UI_INTENT.REVEAL_SETTLEMENT_STEP,
      )).toMatchObject({ ok: true, stepId });
    });
    const finalized = await port.finalize();
    expect(finalized).toMatchObject({
      ok: true,
      duplicate: false,
      view: {
        phase: 'complete',
        suggestedScreenId: 'SCR-POST-DAY-COMPLETE',
      },
      campaign: {
        campaign: { nodeId: 'd2', phase: CAMPAIGN_PHASE.PRE_OPEN },
        economy: { balance: 41, reputation: 12 },
      },
    });

    const reloaded = new CampaignRuntime({
      definition: campaignDefinition,
      saveRepository: repository,
    });
    expect((await reloaded.loadCampaign()).ok).toBe(true);
    expect(reloaded.getState()).toMatchObject({
      campaign: { nodeId: 'd2', completedDayIds: ['d1'] },
      economy: { balance: 41, reputation: 12 },
    });
  });
});
