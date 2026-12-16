import { selectArrivalSeats } from './seatSelection.js';
import { storyGuestForCustomer } from './storyGuests.js';

export const D1_DAY_PHASE = Object.freeze({
  OPEN: 'open',
  CLOSING_DRAIN: 'closing-drain',
  CHARCOAL_DOWN: 'charcoal-down',
  SETTLEMENT: 'settlement',
  COMPLETE: 'complete',
});

export const D1_CUSTOMER_PHASE = Object.freeze({
  THINKING: 'thinking',
  ORDER_READY: 'order-ready',
  WAITING: 'waiting',
  RECEIVED_WAITING_GROUP: 'received-waiting-group',
  EATING: 'eating',
  MEAL_COMPLETE: 'meal-complete',
  LEAVING: 'leaving',
  CLEANUP: 'cleanup',
  DONE: 'done',
});

export const D1_ORDER_STATUS = Object.freeze({
  UNACCEPTED: 'unaccepted',
  ACCEPTED: 'accepted',
  PARTIAL: 'partial',
  GROUP_PENDING: 'group-pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  ABANDONED: 'abandoned',
});

export const D1_QUALITY = Object.freeze({
  PERFECT: 'Perfect',
  GOOD: 'Good',
  OK: 'OK',
  FAIL: 'Fail',
});

export const D1_SETTLEMENT_STEPS = Object.freeze([
  'customers-orders',
  'quality-wait',
  'revenue-tip',
  'reputation-review',
  'recipe-goal',
]);

export const BUSINESS_DAY_ARRIVAL_POLICY = Object.freeze({
  maxAllSeatsEmptyWaitSec: 13,
  autoCloseAfterFinalCustomer: true,
});

const MIN_INDIVIDUAL_ARRIVAL_GAP_MS = 4_000;

const TERMINAL_ORDER_STATUS = new Set([
  D1_ORDER_STATUS.COMPLETED,
  D1_ORDER_STATUS.FAILED,
  D1_ORDER_STATUS.ABANDONED,
]);
const QUALITY_SCORE = Object.freeze({
  [D1_QUALITY.PERFECT]: 100,
  [D1_QUALITY.GOOD]: 40,
  [D1_QUALITY.OK]: 10,
  [D1_QUALITY.FAIL]: 0,
});
const QUALITY_RATE = Object.freeze({
  [D1_QUALITY.PERFECT]: 1,
  [D1_QUALITY.GOOD]: 0.7,
  [D1_QUALITY.OK]: 0.4,
  [D1_QUALITY.FAIL]: 0.1,
});

const clone = (value) => structuredClone(value);

function assertFinite(value, field, { min = 0 } = {}) {
  if (!Number.isFinite(value) || value < min) {
    throw new TypeError(`${field}는 ${min} 이상의 유한한 숫자여야 합니다.`);
  }
}

function assertString(value, field) {
  if (typeof value !== 'string' || value.length === 0) {
    throw new TypeError(`${field} 문자열이 필요합니다.`);
  }
}

export function createBusinessDayDefinition(record, {
  expectedId = null,
  requireD1BusinessPolicy = false,
} = {}) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new TypeError('D1 영업일 정의 객체가 필요합니다.');
  }
  const definition = clone(record);
  assertString(definition.id, 'id');
  if (expectedId !== null && definition.id !== expectedId) {
    throw new TypeError(`영업일 정의 id는 ${expectedId}이어야 합니다.`);
  }
  if (!Array.isArray(definition.seatIds) || definition.seatIds.length === 0) {
    throw new TypeError('D1 좌석 ID가 필요합니다.');
  }
  if (new Set(definition.seatIds).size !== definition.seatIds.length) {
    throw new TypeError('D1 좌석 ID가 중복됐습니다.');
  }
  definition.seatIds.forEach((id, index) => assertString(id, `seatIds[${index}]`));
  assertFinite(definition.sessionTargetMs, 'sessionTargetMs', { min: 1 });
  if (definition.sessionTargetMs > 480_000) {
    throw new TypeError('D1 목표 세션은 8분을 넘을 수 없습니다.');
  }
  const businessWindow = definition.businessWindow;
  if (businessWindow) {
    assertFinite(businessWindow.startMinute, 'businessWindow.startMinute');
    assertFinite(businessWindow.endMinute, 'businessWindow.endMinute', { min: 1 });
    if (businessWindow.endMinute <= businessWindow.startMinute) {
      throw new TypeError('영업 종료 시각은 시작 시각보다 뒤여야 합니다.');
    }
  }
  const arrivalPolicy = definition.arrivalPolicy;
  if (
    arrivalPolicy?.maxAllSeatsEmptyWaitSec !== BUSINESS_DAY_ARRIVAL_POLICY.maxAllSeatsEmptyWaitSec
    || arrivalPolicy?.autoCloseAfterFinalCustomer !== BUSINESS_DAY_ARRIVAL_POLICY.autoCloseAfterFinalCustomer
  ) {
    throw new TypeError('모든 영업일은 빈 가게 13초 이내 입장·마지막 손님 자동 마감 정책이 필요합니다.');
  }
  if (requireD1BusinessPolicy && (
    businessWindow?.startMinute !== 1050
    || businessWindow?.endMinute !== 1590
    || businessWindow?.spansMidnight !== true
  )) {
    throw new TypeError('D1은 17:30~02:30 영업창이 필요합니다.');
  }

  const timing = definition.timingMs ?? {};
  for (const field of ['thinkMin', 'thinkMax', 'eat', 'leave', 'cleanup', 'waitRecovery']) {
    assertFinite(timing[field], `timingMs.${field}`);
  }
  if (timing.thinkMax < timing.thinkMin) {
    throw new TypeError('주문 고민 최대 시간은 최소 시간보다 짧을 수 없습니다.');
  }
  if (timing.cleanup !== 3_000) {
    throw new TypeError('D1 좌석 정리 시간은 3000ms여야 합니다.');
  }

  const limits = definition.limits ?? {};
  for (const field of ['maxActiveOrders', 'maxRiskProcesses']) {
    if (!Number.isInteger(limits[field]) || limits[field] < 1) {
      throw new TypeError(`limits.${field}는 1 이상의 정수여야 합니다.`);
    }
  }

  const economy = definition.economy ?? {};
  assertFinite(economy.baseTip, 'economy.baseTip');
  for (const [menuId, price] of Object.entries(economy.menuPrices ?? {})) {
    assertString(menuId, 'economy.menuPrices key');
    assertFinite(price, `economy.menuPrices.${menuId}`);
  }
  if (Object.keys(economy.menuPrices ?? {}).length === 0) {
    throw new TypeError('D1 메뉴 기본 판매가가 필요합니다.');
  }
  const menuPolicies = definition.menuPolicies ?? {};
  for (const [menuId, policy] of Object.entries(menuPolicies)) {
    if (!(menuId in economy.menuPrices)) {
      throw new TypeError(`메뉴 정책에 대응하는 가격이 없습니다: ${menuId}`);
    }
    if (!['graded', 'none'].includes(policy?.qualityMode ?? 'graded')) {
      throw new TypeError(`지원하지 않는 품질 정책입니다: ${menuId}`);
    }
    assertFinite(policy?.satisfactionWeight ?? 1, `menuPolicies.${menuId}.satisfactionWeight`);
    assertFinite(policy?.waitRecoveryMs ?? timing.waitRecovery, `menuPolicies.${menuId}.waitRecoveryMs`);
    if (policy?.saleLedger != null && typeof policy.saleLedger !== 'boolean') {
      throw new TypeError(`menuPolicies.${menuId}.saleLedger는 boolean이어야 합니다.`);
    }
  }

  if (!Array.isArray(definition.waves) || definition.waves.length === 0) {
    throw new TypeError('D1 손님 파동이 필요합니다.');
  }
  const waveIds = new Set();
  const customerIds = new Set();
  const orderIds = new Map();
  for (const wave of definition.waves) {
    assertString(wave.id, 'wave.id');
    if (waveIds.has(wave.id)) throw new TypeError(`중복 wave id입니다: ${wave.id}`);
    waveIds.add(wave.id);
    assertFinite(wave.atMs, `${wave.id}.atMs`);
    if (wave.atMs >= definition.sessionTargetMs) {
      throw new TypeError(`마감 뒤에 예약된 파동입니다: ${wave.id}`);
    }
    if (!Array.isArray(wave.customers) || wave.customers.length === 0) {
      throw new TypeError(`${wave.id} 손님이 필요합니다.`);
    }
    const groupIds = new Set(wave.customers.map((customer) => customer.groupId).filter(Boolean));
    const groupedCustomerCount = wave.customers.filter((customer) => customer.groupId).length;
    if (groupIds.size > 1 || (groupedCustomerCount > 0 && groupedCustomerCount !== wave.customers.length)) {
      throw new TypeError(`${wave.id}에는 하나의 그룹 전체 또는 개별 손님만 배치할 수 있습니다.`);
    }
    const isAtomicGroup = groupIds.size === 1;
    const finalScheduledArrivalAtMs = wave.atMs
      + (isAtomicGroup ? 0 : MIN_INDIVIDUAL_ARRIVAL_GAP_MS * (wave.customers.length - 1));
    if (finalScheduledArrivalAtMs >= definition.sessionTargetMs) {
      throw new TypeError(`마감 전 모든 손님이 입장할 시간이 부족한 파동입니다: ${wave.id}`);
    }
    for (const customer of wave.customers) {
      assertString(customer.id, `${wave.id}.customer.id`);
      if (customerIds.has(customer.id)) throw new TypeError(`중복 customer id입니다: ${customer.id}`);
      customerIds.add(customer.id);
      assertFinite(customer.patienceMs, `${customer.id}.patienceMs`, { min: 1 });
      assertString(customer.order?.id, `${customer.id}.order.id`);
      const priorOrder = orderIds.get(customer.order.id);
      if (priorOrder) {
        const sharedByGroup = customer.groupId && customer.groupId === priorOrder.groupId;
        const sameLines = JSON.stringify(customer.order.lines) === JSON.stringify(priorOrder.order.lines);
        if (!sharedByGroup || !sameLines) throw new TypeError(`잘못된 공유 order id입니다: ${customer.order.id}`);
      } else {
        orderIds.set(customer.order.id, { groupId: customer.groupId ?? null, order: customer.order });
      }
      if (!Array.isArray(customer.order.lines) || customer.order.lines.length === 0) {
        throw new TypeError(`${customer.order.id} 주문 항목이 필요합니다.`);
      }
      for (const line of customer.order.lines) {
        assertString(line.menuId, `${customer.order.id}.menuId`);
        if (!Number.isInteger(line.quantity) || line.quantity < 1) {
          throw new TypeError(`${customer.order.id} 수량은 1 이상의 정수여야 합니다.`);
        }
        if (!(line.menuId in economy.menuPrices)) {
          throw new TypeError(`${customer.order.id} 메뉴 가격이 없습니다: ${line.menuId}`);
        }
      }
      if (customer.order.lines.every((line) => economy.menuPrices[line.menuId] === 0)) {
        throw new TypeError(`${customer.order.id} 무료 메뉴는 단독 주문할 수 없습니다.`);
      }
    }
  }

  const first = definition.waves[0]?.customers[0];
  if (requireD1BusinessPolicy && (
    first?.id !== 'REGULAR_TSUKIOKA'
    || first.order?.id !== 'D1-ORDER-001'
    || first.order.lines?.[0]?.menuId !== 'beer'
    || first.order.lines?.[0]?.quantity !== 1
    || first.order.lines?.[1]?.menuId !== 'negima'
    || first.order.lines?.[1]?.quantity !== 2
  )) {
    throw new TypeError('D1 첫 주문은 츠키오카의 생맥주 1잔→네기마 2개여야 합니다.');
  }
  for (const wave of definition.waves) {
    for (const requiredId of wave.requiresOrderCompletionIds ?? []) {
      if (!orderIds.has(requiredId)) {
        throw new TypeError(`${wave.id} 선행 주문이 없습니다: ${requiredId}`);
      }
    }
  }
  return Object.freeze(definition);
}

export function createD1BusinessDayDefinition(record) {
  return createBusinessDayDefinition(record, {
    expectedId: 'd1',
    requireD1BusinessPolicy: true,
  });
}

function nextRandom(state) {
  state.randomState = (Math.imul(1664525, state.randomState) + 1013904223) >>> 0;
  return state.randomState / 4294967296;
}

function randomThinkMs(state, definition) {
  const { thinkMin, thinkMax } = definition.timingMs;
  return Math.round(thinkMin + nextRandom(state) * (thinkMax - thinkMin));
}

// 동행은 말풍선·주문·접수가 모두 그룹 하나로 묶여 있다. 생각 시간까지 각자 굴리면
// 먼저 준비된 쪽만 눌리는 것처럼 보이는데 접수는 그룹 전원이 준비돼야 되므로,
// 최대 (thinkMax - thinkMin)만큼 "눌러도 안 되는" 구간이 생긴다. 그래서 그룹은
// 먼저 앉은 동행의 생각 시간을 그대로 쓴다.
function thinkMsFor(state, definition, groupId) {
  if (groupId) {
    const peer = Object.values(state.customers)
      .find((customer) => customer.groupId === groupId
        && customer.phase === D1_CUSTOMER_PHASE.THINKING);
    if (peer) return peer.phaseRemainingMs;
  }
  return randomThinkMs(state, definition);
}

function makeSeat(id) {
  return {
    id,
    status: 'empty',
    customerId: null,
    cleanup: { active: false, progressMs: 0, completionId: null },
  };
}

export function createD1BusinessDayState({ definition, runId, seed = 1 }) {
  assertString(runId, 'runId');
  if (!Number.isInteger(seed) || seed < 0) throw new TypeError('seed는 0 이상의 정수여야 합니다.');
  const state = {
    stateVersion: 1,
    dayId: definition.id,
    runId,
    phase: D1_DAY_PHASE.OPEN,
    randomState: seed >>> 0,
    seatingSeed: seed >>> 0,
    clock: {
      elapsedMs: 0,
      activeMs: 0,
      targetMs: definition.sessionTargetMs,
      gameMinute: definition.businessWindow?.startMinute ?? (17 * 60 + 30),
      paused: false,
      arrivalsClosed: false,
      nextIndividualArrivalAtMs: 0,
      // 다음 입장을 기다리기 시작한 시각. 자리가 비면(정리 완료·전원 퇴장) 켜지고, 실제 입장에
      // 다시 null이 된다. maxAllSeatsEmptyWaitSec만큼 지나면 예정 시각보다 먼저 손님이 온다.
      allSeatsEmptySinceMs: null,
    },
    limits: {
      riskProcessCount: 0,
      peakRiskProcesses: 0,
      peakActiveOrders: 0,
    },
    waves: definition.waves.map((wave) => ({
      id: wave.id,
      status: 'pending',
      nextCustomerIndex: 0,
    })),
    seats: definition.seatIds.map(makeSeat),
    customers: {},
    orders: {},
    serviceSequence: 0,
    ledger: [],
    guestServings: [],
    encounters: [],
    guestStory: { completedIds: [], active: null, pendingIds: [] },
    handledEventIds: [],
    failureCauseIds: [],
    metrics: {
      visitedCustomers: 0,
      acceptedOrders: 0,
      completedOrders: 0,
      abandonedOrders: 0,
      lostCustomers: 0,
      servedItems: 0,
      waitSampleTotalMs: 0,
      cleanedSeats: 0,
      disposedPreparedItems: 0,
      quality: { Perfect: 0, Good: 0, OK: 0, Fail: 0 },
    },
    settlement: {
      completionId: `${runId}:complete`,
      summary: null,
      revealedSteps: [],
      ready: false,
    },
  };
  spawnEligibleWaves(state, definition);
  return state;
}

function operationalOrderCount(state, definition) {
  return Object.values(state.orders).filter((order) => !TERMINAL_ORDER_STATUS.has(order.status)
    && !(definition?.arrivalPolicy.receivedGroupOrdersBlockArrival === false
      && order.status === D1_ORDER_STATUS.GROUP_PENDING)).length;
}

function acceptedOrderCount(state) {
  return Object.values(state.orders).filter((order) => [
    D1_ORDER_STATUS.ACCEPTED,
    D1_ORDER_STATUS.PARTIAL,
  ].includes(order.status)).length;
}

function orderIsResolved(state, orderId) {
  return TERMINAL_ORDER_STATUS.has(state.orders[orderId]?.status);
}

function spawnCustomer(state, definition, customerSpec, seat, waveId) {
  const groupId = customerSpec.groupId ?? null;
  const existingOrder = state.orders[customerSpec.order.id];
  const order = existingOrder ?? {
    id: customerSpec.order.id,
    customerId: customerSpec.id,
    customerIds: [],
    groupId,
    waveId,
    status: D1_ORDER_STATUS.UNACCEPTED,
    lines: customerSpec.order.lines.map((line, index) => ({
      id: `${customerSpec.order.id}:line:${index + 1}`,
      menuId: line.menuId,
      seasoning: line.seasoning ?? null,
      quantity: line.quantity,
      servedQualities: [],
    })),
    acceptedAtMs: null,
    completedAtMs: null,
    satisfaction: null,
    rewardsApplied: false,
  };
  order.customerIds.push(customerSpec.id);
  if (!existingOrder) state.orders[order.id] = order;
  state.customers[customerSpec.id] = {
    id: customerSpec.id,
    typeId: customerSpec.typeId,
    groupId,
    seatId: seat.id,
    orderId: order.id,
    phase: D1_CUSTOMER_PHASE.THINKING,
    phaseRemainingMs: thinkMsFor(state, definition, groupId),
    patienceMs: customerSpec.patienceMs,
    waitRemainingMs: null,
    departureCause: null,
  };
  seat.status = 'occupied';
  seat.customerId = customerSpec.id;
  state.metrics.visitedCustomers += 1;
}

// Preserve the opening wave as a low-pressure warm-up, independent of guest identity.
// Subsequent arrivals keep the existing timing and concurrency budget.
const SEATED_VISIBLE_PHASES = new Set([
  D1_CUSTOMER_PHASE.THINKING,
  D1_CUSTOMER_PHASE.ORDER_READY,
  D1_CUSTOMER_PHASE.WAITING,
  D1_CUSTOMER_PHASE.RECEIVED_WAITING_GROUP,
  D1_CUSTOMER_PHASE.EATING,
]);

function recordEncounters(state, encounters) {
  const seated = [];
  for (const seat of state.seats) {
    if (seat.status !== 'occupied') continue;
    const guest = state.customers[seat.customerId];
    if (guest?.seatId !== seat.id || !SEATED_VISIBLE_PHASES.has(guest.phase)) continue;
    const key = storyGuestForCustomer(guest.id)?.key;
    if (key) seated.push(key);
  }
  seated.sort();
  for (let i = 0; i < seated.length; i++) {
    for (let j = i + 1; j < seated.length; j++) {
      if (seated[i] !== seated[j]) encounters.add(`${seated[i]}:${seated[j]}`);
    }
  }
}

function firstWaveStillSeated(state, definition) {
  return (definition.waves[0]?.customers ?? []).some((customer) => (
    SEATED_VISIBLE_PHASES.has(state.customers[customer.id]?.phase)
  ));
}

function spawnEligibleWaves(state, definition) {
  if (state.clock.arrivalsClosed || state.phase !== D1_DAY_PHASE.OPEN) return;
  for (let index = 0; index < definition.waves.length; index += 1) {
    const waveSpec = definition.waves[index];
    const waveState = state.waves[index];
    if (waveState.status !== 'pending') continue;
    if (index > 0 && firstWaveStillSeated(state, definition)) break;
    const emptyWaitLimitMs = definition.arrivalPolicy.maxAllSeatsEmptyWaitSec * 1000;
    const emptyDeadlineMs = state.clock.allSeatsEmptySinceMs != null && Number.isFinite(emptyWaitLimitMs)
      ? state.clock.allSeatsEmptySinceMs + emptyWaitLimitMs
      : Number.POSITIVE_INFINITY;
    if (state.clock.elapsedMs < Math.min(waveSpec.atMs, emptyDeadlineMs)) break;
    if (!(waveSpec.requiresOrderCompletionIds ?? []).every((id) => orderIsResolved(state, id))) break;

    const grouped = waveSpec.customers.length > 1
      && waveSpec.customers.every((customer) => customer.groupId === waveSpec.customers[0].groupId)
      && waveSpec.customers[0].groupId;
    if (grouped) {
      const arrivingOrderCount = new Set(waveSpec.customers.map((customer) => customer.order.id)).size;
      if (operationalOrderCount(state, definition) + arrivingOrderCount > definition.limits.maxActiveOrders) break;
      const seats = selectArrivalSeats(state, waveSpec.customers);
      if (!seats) break;
      waveSpec.customers.forEach((customer, customerIndex) => {
        spawnCustomer(state, definition, customer, seats[customerIndex], waveSpec.id);
      });
      waveState.nextCustomerIndex = waveSpec.customers.length;
      waveState.status = 'spawned';
      state.clock.allSeatsEmptySinceMs = null;
      state.limits.peakActiveOrders = Math.max(state.limits.peakActiveOrders, operationalOrderCount(state, definition));
      continue;
    }

    if (state.clock.elapsedMs < (state.clock.nextIndividualArrivalAtMs ?? 0)) break;
    const customerIndex = waveState.nextCustomerIndex ?? 0;
    const customer = waveSpec.customers[customerIndex];
    if (!customer) {
      waveState.status = 'spawned';
      continue;
    }
    if (operationalOrderCount(state, definition) + 1 > definition.limits.maxActiveOrders) break;
    const nextGroup = definition.waves.slice(index + 1).find((wave, offset) => (
      state.waves[index + 1 + offset].status === 'pending' && wave.customers.length > 1
      && wave.customers[0].groupId && wave.customers.every(c => c.groupId === wave.customers[0].groupId)
    ));
    const seat = selectArrivalSeats(state, [customer], { upcomingGroupSize: nextGroup?.customers.length })?.[0];
    if (!seat) break;
    spawnCustomer(state, definition, customer, seat, waveSpec.id);
    waveState.nextCustomerIndex = customerIndex + 1;
    if (waveState.nextCustomerIndex >= waveSpec.customers.length) waveState.status = 'spawned';
    state.clock.nextIndividualArrivalAtMs = state.clock.elapsedMs + MIN_INDIVIDUAL_ARRIVAL_GAP_MS;
    state.clock.allSeatsEmptySinceMs = null;
    state.limits.peakActiveOrders = Math.max(state.limits.peakActiveOrders, operationalOrderCount(state, definition));
    return;
  }
}

function ledgerEntry(state, entry) {
  if (!state.ledger.some((item) => item.id === entry.id)) state.ledger.push(entry);
}

function salePrice(definition, menuId, quality) {
  const calculated = Math.floor(definition.economy.menuPrices[menuId] * QUALITY_RATE[quality]);
  return quality === D1_QUALITY.FAIL ? Math.max(1, calculated) : calculated;
}

function menuPolicy(definition, menuId) {
  const configured = definition.menuPolicies?.[menuId] ?? {};
  return {
    qualityMode: configured.qualityMode ?? 'graded',
    satisfactionWeight: configured.satisfactionWeight ?? 1,
    saleLedger: configured.saleLedger ?? true,
    waitRecoveryMs: configured.waitRecoveryMs ?? definition.timingMs.waitRecovery,
  };
}

export function seasoningMatches(line, seasoning) {
  // 양념을 생략한 기존 모의 명령만 허용한다. 초기 주문의 none 꼬치는 기본 소금이다.
  if (seasoning == null) return true;
  if (line.seasoning === 'tare' || line.seasoning === 'salt') return seasoning === line.seasoning;
  return seasoning === 'none'
    || (seasoning === 'salt' && ['negima', 'momo', 'kawa'].includes(line.menuId));
}

function remainingItems(lines) {
  return lines.reduce((sum, line) => sum + line.quantity - line.servedQualities.length, 0);
}

function serviceEvent(state, customer, endReason, item = {}) {
  state.serviceSequence += 1;
  return {
    sequence: state.serviceSequence,
    servedAtMs: state.clock.activeMs,
    customerId: customer.id,
    groupId: customer.groupId,
    seatId: customer.seatId,
    orderId: customer.orderId,
    eventId: item.eventId ?? null,
    productId: item.productId ?? null,
    menuId: item.menuId ?? null,
    seasoning: item.seasoning ?? null,
    quality: item.quality ?? null,
    remaining: item.remaining ?? 0,
    endReason,
  };
}

function orderQualitySamples(order, definition) {
  return order.lines.flatMap((line) => {
    const policy = menuPolicy(definition, line.menuId);
    if (policy.qualityMode === 'none' || policy.satisfactionWeight === 0) return [];
    return line.servedQualities
      .filter((quality) => quality != null)
      .map((quality) => ({ quality, weight: policy.satisfactionWeight }));
  });
}

function rewardCompletedOrder(state, definition, order) {
  if (order.rewardsApplied) return;
  order.rewardsApplied = true;
  ledgerEntry(state, {
    id: `tip:${order.id}`,
    type: 'tip',
    amount: definition.economy.baseTip,
    orderId: order.id,
  });
  const reputation = order.satisfaction === 100 ? 3 : order.satisfaction >= 80 ? 1 : 0;
  if (reputation !== 0) {
    ledgerEntry(state, {
      id: `reputation:success:${order.id}`,
      type: 'reputation',
      amount: reputation,
      orderId: order.id,
    });
  }
  state.metrics.completedOrders += 1;
}

function startEating(state, definition, customer, order) {
  order.status = D1_ORDER_STATUS.COMPLETED;
  rewardCompletedOrder(state, definition, order);
  customer.phase = D1_CUSTOMER_PHASE.EATING;
  customer.phaseRemainingMs = definition.timingMs.eat;
  customer.waitRemainingMs = null;
}

function finalizeGroupIfReady(state, definition, groupId) {
  if (!groupId) return;
  const members = Object.values(state.customers).filter((customer) => customer.groupId === groupId);
  const orders = members.map((customer) => state.orders[customer.orderId]);
  if (!orders.length || !orders.every((order) => order.status === D1_ORDER_STATUS.GROUP_PENDING)) return;
  members.forEach((customer, index) => startEating(state, definition, customer, orders[index]));
}

function completeReceivedOrder(state, definition, customer, order) {
  const samples = orderQualitySamples(order, definition);
  const totalWeight = samples.reduce((sum, sample) => sum + sample.weight, 0);
  order.satisfaction = totalWeight > 0
    ? Math.floor(samples.reduce(
      (sum, sample) => sum + QUALITY_SCORE[sample.quality] * sample.weight,
      0,
    ) / totalWeight)
    : 100;
  order.completedAtMs = state.clock.elapsedMs;
  if ((order.customerIds?.length ?? 1) > 1) {
    order.status = D1_ORDER_STATUS.COMPLETED;
    rewardCompletedOrder(state, definition, order);
    for (const customerId of order.customerIds) {
      const member = state.customers[customerId];
      member.phase = D1_CUSTOMER_PHASE.EATING;
      member.phaseRemainingMs = definition.timingMs.eat;
      member.waitRemainingMs = null;
    }
    return;
  }
  if (customer.groupId) {
    order.status = D1_ORDER_STATUS.GROUP_PENDING;
    customer.phase = D1_CUSTOMER_PHASE.RECEIVED_WAITING_GROUP;
    customer.waitRemainingMs = null;
    finalizeGroupIfReady(state, definition, customer.groupId);
    return;
  }
  startEating(state, definition, customer, order);
}

function groupMembers(state, customer) {
  if (!customer.groupId) return [customer];
  return Object.values(state.customers).filter((item) => item.groupId === customer.groupId);
}

function failCustomers(state, definition, customer, cause) {
  const causeId = customer.groupId ? `${cause}:${customer.groupId}` : `${cause}:${customer.id}`;
  if (state.failureCauseIds.includes(causeId)) return;
  state.failureCauseIds.push(causeId);
  for (const member of groupMembers(state, customer)) {
    if ([D1_CUSTOMER_PHASE.LEAVING, D1_CUSTOMER_PHASE.CLEANUP, D1_CUSTOMER_PHASE.DONE].includes(member.phase)) continue;
    const order = state.orders[member.orderId];
    if (!TERMINAL_ORDER_STATUS.has(order.status)) {
      order.status = cause === 'fail-quality' ? D1_ORDER_STATUS.FAILED : D1_ORDER_STATUS.ABANDONED;
      state.metrics.abandonedOrders += 1;
    }
    member.phase = D1_CUSTOMER_PHASE.LEAVING;
    member.phaseRemainingMs = definition.timingMs.leave;
    member.waitRemainingMs = null;
    member.departureCause = cause;
    state.metrics.lostCustomers += 1;
  }
  ledgerEntry(state, {
    id: `reputation:failure:${causeId}`,
    type: 'reputation',
    amount: -1,
    causeId,
    // Fail은 수령 내역에 남는다. 시간 초과만 공통 이탈 사유와 함께 한 번 기록한다.
    ...(cause === 'patience' && { departure: serviceEvent(state, customer, cause) }),
  });
}

function syncMealDepartures(state, definition) {
  const groups = new Set(
    Object.values(state.customers).map((customer) => customer.groupId).filter(Boolean),
  );
  for (const groupId of groups) {
    const members = Object.values(state.customers).filter((customer) => customer.groupId === groupId);
    if (members.every((customer) => customer.phase === D1_CUSTOMER_PHASE.MEAL_COMPLETE)) {
      for (const member of members) {
        member.phase = D1_CUSTOMER_PHASE.LEAVING;
        member.phaseRemainingMs = definition.timingMs.leave;
      }
    }
  }
  for (const customer of Object.values(state.customers)) {
    if (!customer.groupId && customer.phase === D1_CUSTOMER_PHASE.MEAL_COMPLETE) {
      customer.phase = D1_CUSTOMER_PHASE.LEAVING;
      customer.phaseRemainingMs = definition.timingMs.leave;
    }
  }
}

function completeCleanup(state, seat) {
  const customer = state.customers[seat.customerId];
  if (customer) customer.phase = D1_CUSTOMER_PHASE.DONE;
  seat.status = 'empty';
  seat.customerId = null;
  seat.cleanup.active = false;
  seat.cleanup.progressMs = 0;
  seat.cleanup.completionId = `cleanup:${customer?.id ?? seat.id}`;
  state.metrics.cleanedSeats += 1;
  trackAllTablesVacated(state);
}

function trackAllTablesVacated(state) {
  const hasSeatedCustomer = state.seats.some((seat) => seat.status === 'occupied');
  if (
    !hasSeatedCustomer
    && state.waves.some((wave) => wave.status === 'pending')
    && state.clock.allSeatsEmptySinceMs == null
  ) {
    state.clock.allSeatsEmptySinceMs = state.clock.elapsedMs;
  }
}

function progressTimers(state, definition, deltaMs) {
  const expired = [];
  for (const customer of Object.values(state.customers)) {
    if (customer.phase === D1_CUSTOMER_PHASE.THINKING) {
      customer.phaseRemainingMs -= deltaMs;
      if (customer.phaseRemainingMs <= 0) {
        customer.phase = D1_CUSTOMER_PHASE.ORDER_READY;
        customer.phaseRemainingMs = 0;
      }
    } else if (customer.phase === D1_CUSTOMER_PHASE.WAITING) {
      customer.waitRemainingMs -= deltaMs;
      if (customer.waitRemainingMs <= 0) expired.push(customer);
    } else if (customer.phase === D1_CUSTOMER_PHASE.EATING) {
      customer.phaseRemainingMs -= deltaMs;
      if (customer.phaseRemainingMs <= 0) {
        customer.phase = D1_CUSTOMER_PHASE.MEAL_COMPLETE;
        customer.phaseRemainingMs = 0;
      }
    } else if (customer.phase === D1_CUSTOMER_PHASE.LEAVING) {
      customer.phaseRemainingMs -= deltaMs;
      if (customer.phaseRemainingMs <= 0) {
        customer.phase = D1_CUSTOMER_PHASE.CLEANUP;
        customer.phaseRemainingMs = 0;
        const seat = state.seats.find((item) => item.id === customer.seatId);
        seat.status = 'cleanup';
      }
    }
  }
  for (const customer of expired) failCustomers(state, definition, customer, 'patience');
  syncMealDepartures(state, definition);
  trackAllTablesVacated(state);
  for (const seat of state.seats) {
    if (seat.status !== 'cleanup' || !seat.cleanup.active) continue;
    seat.cleanup.progressMs += deltaMs;
    if (seat.cleanup.progressMs >= definition.timingMs.cleanup) completeCleanup(state, seat);
  }
}

function updateGameClock(state, definition) {
  const ratio = Math.min(1, state.clock.elapsedMs / state.clock.targetMs);
  const startMinute = definition.businessWindow?.startMinute ?? (17 * 60 + 30);
  const endMinute = definition.businessWindow?.endMinute ?? (23 * 60 + 30);
  state.clock.gameMinute = Math.round(startMinute + ratio * (endMinute - startMinute));
}

function hasUnfinishedDayState(state) {
  const activeCustomers = Object.values(state.customers)
    .some((customer) => customer.phase !== D1_CUSTOMER_PHASE.DONE);
  const openOrders = Object.values(state.orders).some((order) => !TERMINAL_ORDER_STATUS.has(order.status));
  return activeCustomers || openOrders || state.seats.some((seat) => seat.status !== 'empty');
}

function updateClosingPhase(state, definition) {
  const allArrivalsResolved = state.waves.every((wave) => wave.status !== 'pending');
  const finalCleanupComplete = definition.arrivalPolicy.autoCloseAfterFinalCustomer
    && allArrivalsResolved
    && !hasUnfinishedDayState(state);
  if (
    state.phase === D1_DAY_PHASE.OPEN
    && (state.clock.elapsedMs >= state.clock.targetMs || finalCleanupComplete)
  ) {
    state.clock.arrivalsClosed = true;
    state.phase = D1_DAY_PHASE.CLOSING_DRAIN;
    state.waves.forEach((wave) => {
      if (wave.status === 'pending') wave.status = 'skipped-at-close';
    });
  }
  if (
    state.phase === D1_DAY_PHASE.CLOSING_DRAIN
    && !hasUnfinishedDayState(state)
    && state.limits.riskProcessCount === 0
  ) {
    state.phase = D1_DAY_PHASE.CHARCOAL_DOWN;
  }
}

export function advanceD1BusinessDay(state, definition, deltaMs) {
  assertFinite(deltaMs, 'deltaMs');
  if (deltaMs === 0 || state.clock.paused || [
    D1_DAY_PHASE.SETTLEMENT,
    D1_DAY_PHASE.COMPLETE,
  ].includes(state.phase)) return clone(state);
  const next = clone(state);
  const encounters = new Set(next.encounters);
  let observedVisitors = -1;
  let remaining = deltaMs;
  while (remaining > 0) {
    const step = Math.min(remaining, 100);
    // 입장 마감으로 표시 시각이 멈춘 뒤에도 실제 제공 시각은 흘러간다.
    if ([D1_DAY_PHASE.OPEN, D1_DAY_PHASE.CLOSING_DRAIN].includes(next.phase)) {
      // 구간 끝에 퇴장·입장이 겹쳐도 만남이 아니다. 같은 호출 안에서는 새 입장 뒤에만 새 쌍이 생긴다.
      if (observedVisitors !== next.metrics.visitedCustomers) {
        recordEncounters(next, encounters);
        observedVisitors = next.metrics.visitedCustomers;
      }
      next.clock.activeMs += step;
    }
    if (next.phase === D1_DAY_PHASE.OPEN) {
      next.clock.elapsedMs = Math.min(next.clock.targetMs, next.clock.elapsedMs + step);
      updateGameClock(next, definition);
    }
    progressTimers(next, definition, step);
    spawnEligibleWaves(next, definition);
    updateClosingPhase(next, definition);
    remaining -= step;
  }
  next.encounters = [...encounters];
  return next;
}

function commandError(state, reason, details = {}) {
  return { state: clone(state), applied: false, duplicate: false, reason, ...details };
}

function prepareCommand(state, eventId) {
  assertString(eventId, 'eventId');
  if (state.handledEventIds.includes(eventId)) {
    return { duplicate: true, result: { state: clone(state), applied: false, duplicate: true } };
  }
  const next = clone(state);
  next.handledEventIds.push(eventId);
  return { duplicate: false, next };
}

function serveItems(state, next, definition, command) {
  const customer = next.customers[command.customerId];
  const order = customer ? next.orders[customer.orderId] : null;
  if (!customer || !order) return commandError(state, 'customer-not-found');
  if (customer.phase !== D1_CUSTOMER_PHASE.WAITING) {
    return commandError(state, 'customer-not-waiting', { endReason: customer.departureCause });
  }
  const physical = Object.hasOwn(command, 'productIds');
  if (physical) {
    if (next.clock.paused) return commandError(state, 'business-paused');
    const seat = next.seats.find((candidate) => candidate.id === command.seatId);
    if (seat?.status !== 'occupied' || seat.customerId !== customer.id || command.orderId !== order.id
      || !order.customerIds.includes(customer.id)) {
      return commandError(state, 'target-changed');
    }
    const ids = command.productIds;
    if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length
      || [...ids].some((id) => typeof id !== 'string' || !id)
      || next.guestServings.some((entry) => ids.includes(entry?.productId))) {
      return commandError(state, 'product-unavailable');
    }
  }
  // 선반이 없는 모의 영업은 종전 단일 명령을 유지하고 실물 ID를 만들어 내지 않는다.
  const productIds = command.productIds ?? [null];
  const seasoning = physical ? command.seasoning ?? 'none' : command.seasoning;
  const lines = order.lines.filter((line) => line.menuId === command.menuId
    && seasoningMatches(line, seasoning));
  if (remainingItems(lines) < productIds.length) return commandError(state, 'menu-mismatch');
  const policy = menuPolicy(definition, command.menuId);
  const quality = policy.qualityMode === 'none' ? null : command.quality;
  if (policy.qualityMode === 'graded' && !Object.values(D1_QUALITY).includes(quality)) {
    return commandError(state, 'invalid-quality');
  }

  const receipts = [];
  let remaining = remainingItems(order.lines);
  for (const productId of productIds) {
    const line = lines.find((item) => item.servedQualities.length < item.quantity);
    line.servedQualities.push(quality);
    remaining -= 1;
    next.metrics.servedItems += 1;
    if (quality != null) next.metrics.quality[quality] += 1;
    next.metrics.waitSampleTotalMs += Math.max(0, customer.patienceMs - customer.waitRemainingMs);
    const endReason = quality === D1_QUALITY.FAIL ? 'fail-quality' : remaining === 0 ? 'completed' : null;
    const receipt = serviceEvent(next, customer, endReason, {
      eventId: command.eventId,
      productId,
      menuId: line.menuId,
      seasoning: command.seasoning ?? line.seasoning,
      quality,
      remaining: endReason ? 0 : remaining,
    });
    // 무료 사라다를 포함해 수령한 사실만 손님의 기억과 화면 양쪽에서 읽는다.
    next.guestServings.push(receipt);
    receipts.push(receipt);
    if (policy.saleLedger && definition.economy.menuPrices[line.menuId] > 0) {
      ledgerEntry(next, {
        id: productId ? `product-sale:${productId}` : `sale:${command.eventId}`,
        type: 'sale',
        amount: salePrice(definition, line.menuId, quality),
        sequence: receipt.sequence,
        productId,
        orderId: order.id,
        customerId: customer.id,
        menuId: line.menuId,
        quality,
      });
    }
    if (endReason === 'fail-quality') {
      failCustomers(next, definition, customer, endReason);
      break;
    }
    if (endReason === 'completed') {
      completeReceivedOrder(next, definition, customer, order);
      spawnEligibleWaves(next, definition);
      break;
    }
    order.status = D1_ORDER_STATUS.PARTIAL;
    for (const customerId of order.customerIds ?? [customer.id]) {
      const member = next.customers[customerId];
      if (member?.phase !== D1_CUSTOMER_PHASE.WAITING) continue;
      member.waitRemainingMs = Math.min(member.patienceMs, member.waitRemainingMs + policy.waitRecoveryMs);
    }
  }
  const last = receipts.at(-1);
  return {
    state: next,
    applied: true,
    duplicate: false,
    appliedProductIds: physical ? receipts.map((entry) => entry.productId) : [],
    receipts,
    partial: last.endReason === null,
    completedOrder: last.endReason === 'completed',
    left: last.endReason === 'fail-quality',
    endReason: last.endReason,
    remaining: last.remaining,
  };
}

export function dispatchD1Command(state, definition, command) {
  if (!command || typeof command !== 'object') throw new TypeError('D1 command가 필요합니다.');
  const prepared = prepareCommand(state, command.eventId);
  if (prepared.duplicate) return prepared.result;
  const next = prepared.next;

  if (command.type === 'pause') {
    next.clock.paused = true;
    return { state: next, applied: true, duplicate: false };
  }
  if (command.type === 'resume') {
    next.clock.paused = false;
    return { state: next, applied: true, duplicate: false };
  }
  if (command.type === 'set-risk-count') {
    if (
      !Number.isInteger(command.count)
      || command.count < 0
      || command.count > definition.limits.maxRiskProcesses
    ) {
      return commandError(state, 'risk-cap-exceeded', {
        maxRiskProcesses: definition.limits.maxRiskProcesses,
      });
    }
    next.limits.riskProcessCount = command.count;
    next.limits.peakRiskProcesses = Math.max(next.limits.peakRiskProcesses, command.count);
    updateClosingPhase(next, definition);
    return { state: next, applied: true, duplicate: false };
  }
  if (command.type === 'accept-order') {
    const order = next.orders[command.orderId];
    const customer = order ? next.customers[order.customerId] : null;
    if (!order || !customer) return commandError(state, 'order-not-found');
    if (order.status !== D1_ORDER_STATUS.UNACCEPTED || customer.phase !== D1_CUSTOMER_PHASE.ORDER_READY) {
      return commandError(state, 'order-not-ready');
    }
    if (acceptedOrderCount(next) >= definition.limits.maxActiveOrders) {
      return commandError(state, 'active-order-cap');
    }
    order.status = D1_ORDER_STATUS.ACCEPTED;
    order.acceptedAtMs = next.clock.elapsedMs;
    for (const customerId of order.customerIds ?? [customer.id]) {
      const member = next.customers[customerId];
      member.phase = D1_CUSTOMER_PHASE.WAITING;
      member.waitRemainingMs = member.patienceMs;
    }
    next.metrics.acceptedOrders += 1;
    return { state: next, applied: true, duplicate: false };
  }
  if (command.type === 'serve-item') {
    return serveItems(state, next, definition, command);
  }
  if (command.type === 'begin-cleanup') {
    const seat = next.seats.find((item) => item.id === command.seatId);
    if (!seat || seat.status !== 'cleanup') return commandError(state, 'seat-not-cleanable');
    seat.cleanup.active = true;
    seat.cleanup.progressMs = 0;
    return { state: next, applied: true, duplicate: false };
  }
  if (command.type === 'cancel-cleanup') {
    const seat = next.seats.find((item) => item.id === command.seatId);
    if (!seat || seat.status !== 'cleanup') return commandError(state, 'seat-not-cleanable');
    seat.cleanup.active = false;
    seat.cleanup.progressMs = 0;
    return { state: next, applied: true, duplicate: false };
  }
  if (command.type === 'lower-charcoal') {
    if (next.phase !== D1_DAY_PHASE.CHARCOAL_DOWN) return commandError(state, 'day-not-drained');
    if (next.limits.riskProcessCount !== 0) return commandError(state, 'risk-process-active');
    const disposed = command.disposedPreparedItems ?? 0;
    if (!Number.isInteger(disposed) || disposed < 0) {
      return commandError(state, 'invalid-disposed-count');
    }
    next.metrics.disposedPreparedItems = disposed;
    next.encounters ??= [];
    next.phase = D1_DAY_PHASE.SETTLEMENT;
    next.settlement.summary = summarizeD1Settlement(next);
    return { state: next, applied: true, duplicate: false };
  }
  if (command.type === 'reveal-settlement-step') {
    if (next.phase !== D1_DAY_PHASE.SETTLEMENT) return commandError(state, 'not-settlement');
    const index = next.settlement.revealedSteps.length;
    if (index >= D1_SETTLEMENT_STEPS.length) return commandError(state, 'settlement-already-ready');
    next.settlement.revealedSteps.push(D1_SETTLEMENT_STEPS[index]);
    next.settlement.ready = next.settlement.revealedSteps.length === D1_SETTLEMENT_STEPS.length;
    return {
      state: next,
      applied: true,
      duplicate: false,
      stepId: D1_SETTLEMENT_STEPS[index],
      ready: next.settlement.ready,
    };
  }
  return commandError(state, 'unsupported-command');
}

function sumLedger(state, type) {
  return state.ledger
    .filter((entry) => entry.type === type)
    .reduce((sum, entry) => sum + entry.amount, 0);
}

export function summarizeD1Settlement(state) {
  const revenue = sumLedger(state, 'sale');
  const tip = sumLedger(state, 'tip');
  const reputation = sumLedger(state, 'reputation');
  return {
    dayId: state.dayId,
    completionId: state.settlement.completionId,
    encounters: [...(state.encounters ?? [])],
    customers: {
      visited: state.metrics.visitedCustomers,
      lost: state.metrics.lostCustomers,
      cleanedSeats: state.metrics.cleanedSeats,
    },
    orders: {
      accepted: state.metrics.acceptedOrders,
      completed: state.metrics.completedOrders,
      abandoned: state.metrics.abandonedOrders,
    },
    quality: clone(state.metrics.quality),
    wait: {
      averageMs: state.metrics.servedItems
        ? Math.round(state.metrics.waitSampleTotalMs / state.metrics.servedItems)
        : 0,
    },
    economy: {
      revenue,
      tip,
      total: revenue + tip,
      reputation,
    },
    operations: {
      peakActiveOrders: state.limits.peakActiveOrders,
      peakRiskProcesses: state.limits.peakRiskProcesses,
      disposedPreparedItems: state.metrics.disposedPreparedItems,
      elapsedMs: state.clock.elapsedMs,
    },
  };
}

export function buildD1CampaignReward(summary) {
  return {
    balance: summary.economy.total,
    reputation: summary.economy.reputation,
    unlockIds: ['recipe-momo', 'menu-momo', 'day-d2'],
    storyFlagIds: ['d1-complete', 'momo-restored'],
  };
}

export function buildBusinessDayCampaignReward(summary, definition) {
  if (definition.id === 'd1') return buildD1CampaignReward(summary);
  return {
    balance: summary.economy.total,
    reputation: summary.economy.reputation,
    unlockIds: [...(definition.campaignReward?.unlockIds ?? [`day-${definition.nextNodeId}`])],
    storyFlagIds: [...(definition.campaignReward?.storyFlagIds ?? [`${definition.id}-complete`])],
  };
}

export function markD1BusinessDayComplete(state) {
  if (state.phase !== D1_DAY_PHASE.SETTLEMENT || !state.settlement.ready) {
    throw new TypeError('정산 5단계를 모두 확인한 뒤에만 D1을 완료할 수 있습니다.');
  }
  return { ...clone(state), phase: D1_DAY_PHASE.COMPLETE };
}

function validEncounters(state, definition) {
  const { encounters, settlement } = state;
  const saved = settlement?.summary?.encounters;
  // 예전 영업에는 시간 구간별 기록이 없다. 방문 명단만으로 만남을 복원하지 않는다.
  if (encounters === undefined) return saved === undefined;
  if (!Array.isArray(encounters) || new Set(encounters).size !== encounters.length) return false;
  if (settlement?.summary && (!Array.isArray(saved) || saved.length !== encounters.length
    || encounters.some((pair, index) => pair !== saved[index]))) return false;
  const visited = new Set();
  for (const wave of definition.waves) {
    for (const { id } of wave.customers) {
      const key = storyGuestForCustomer(id)?.key;
      if (key && state.customers?.[id]?.id === id) visited.add(key);
    }
  }
  for (const pair of encounters) {
    if (typeof pair !== 'string') return false;
    const [a, b, extra] = pair.split(':');
    if (extra !== undefined || !visited.has(a) || !visited.has(b) || a >= b) return false;
  }
  return true;
}

export function validateD1BusinessDayState(state, definition) {
  const errors = [];
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return { valid: false, errors: ['D1 상태가 객체가 아닙니다.'] };
  }
  if (state.stateVersion !== 1) errors.push('지원하지 않는 D1 stateVersion입니다.');
  if (state.dayId !== definition.id) errors.push('D1 dayId가 정의와 다릅니다.');
  if (!Object.values(D1_DAY_PHASE).includes(state.phase)) errors.push('D1 phase가 올바르지 않습니다.');
  if (state.seats?.length !== definition.seatIds.length) errors.push('D1 좌석 수가 정의와 다릅니다.');
  if (!validEncounters(state, definition)) errors.push('단골 만남 기록이 방문자 또는 정산과 일치하지 않습니다.');
  if (new Set(state.handledEventIds ?? []).size !== (state.handledEventIds ?? []).length) {
    errors.push('D1 처리 이벤트 ID가 중복됐습니다.');
  }
  if (state.limits?.riskProcessCount > definition.limits.maxRiskProcesses) {
    errors.push('D1 위험 공정 상한을 넘었습니다.');
  }
  if (acceptedOrderCount(state) > definition.limits.maxActiveOrders) {
    errors.push('D1 활성 주문 상한을 넘었습니다.');
  }
  return { valid: errors.length === 0, errors };
}

export function d1DebugView(state) {
  return {
    phase: state.phase,
    clock: clone(state.clock),
    activeOrders: acceptedOrderCount(state),
    riskProcesses: state.limits.riskProcessCount,
    waves: clone(state.waves),
    seats: clone(state.seats),
    customers: clone(state.customers),
    orders: clone(state.orders),
    settlement: clone(state.settlement),
  };
}
