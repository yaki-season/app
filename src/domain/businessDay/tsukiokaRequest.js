import { guestVisit, readTsukiokaVisit, STORY_CUSTOMER_ID } from './guestMemory.js';

const requests = {
  'complete-beer': { kind: 'first', menuId: 'beer' },
  'complete-negima': { kind: 'first', menuId: 'momo' },
  'beer-only': { kind: 'first', menuId: 'momo' },
  'negima-only': { kind: 'first', menuId: 'beer' },
  'short-negima': { kind: 'first', menuId: 'momo' },
  empty: { kind: 'any', menuId: null },
  'fail-beer': { kind: 'retry', menuId: 'beer' },
  'fail-negima': { kind: 'retry', menuId: 'momo' },
};

const menus = ['beer', 'momo'];

export function isTsukiokaRequestOrder(order) {
  return !order?.groupId && (order?.customerIds?.length ?? 1) === 1
    && Array.isArray(order?.lines) && order.lines.length === 2
    && menus.every(id => order.lines.some(line => line?.menuId === id && line.quantity === 1));
}

// 양쪽을 한 개씩 주문한 경우에만 부탁을 만든다. 표시 순서만 바꾸고 실제 주문은 그대로 둔다.
export function orderForRequest(order, request) {
  if (request?.kind !== 'first' || request.status !== 'pending'
    || order?.customerId !== STORY_CUSTOMER_ID || order.lines[0]?.menuId === request.menuId) return order;
  return { ...order, lines: [...order.lines].reverse() };
}

function missedFirst(request, firstMenuId) {
  return request.kind === 'first' && firstMenuId !== request.menuId;
}

// 편성에 따라 첫 손님과 주문 번호가 달라져도 츠키오카 본인의 접수 내역만 읽는다.
export function tsukiokaRequest(business, flagIds) {
  if (business?.dayId !== 'd2') return null;
  const memory = readTsukiokaVisit(flagIds);
  if (!memory) return null;
  const { customer, order, servings } = guestVisit(business);
  if (order?.acceptedAtMs == null || order.status === 'unaccepted' || customer.groupId
    || (order.customerId != null && order.customerId !== customer.id)
    || !isTsukiokaRequestOrder(order)) return null;

  // 구버전은 수령 배열의 기록 순서를 보존한다. 현재 주문서의 행 순서는 제공 순서가 아니다.
  const receipts = servings.filter(item => item.customerId === customer.id
    && (item.orderId == null || item.orderId === customer.orderId) && menus.includes(item.menuId));
  const received = receipts.filter(item => item.quality && item.quality !== 'Fail').map(item => item.menuId);
  const firstMenuId = received[0] ?? null;
  const { kind, menuId } = requests[memory];

  let status = 'pending';
  if (order.status === 'abandoned' || order.status === 'failed' || customer.departureCause
    || receipts.some(item => item.quality === 'Fail')) {
    status = 'failed';
  } else if ((order.status === 'partial' && !firstMenuId)
    || (order.status === 'completed' && !menus.every(id => received.includes(id)))) {
    // 수령 기록이 사라진 저장에서는 누가 무엇을 먼저 받았는지 추측하지 않는다.
    return null;
  } else if (firstMenuId && missedFirst(requests[memory], firstMenuId)) {
    status = 'missed';
  } else if (firstMenuId && (kind !== 'retry' || received.includes(menuId))) {
    status = order.status === 'completed' ? 'fulfilled' : 'matched';
  }
  return { memory, kind, menuId, firstMenuId, status };
}

const resultPrefix = 'guest:tsukioka:d2:request:';

// 마감 때는 첫 정상 수령과 최종 결과만 남긴다. 부탁의 종류와 대상은 첫날 기억에서 복원한다.
export function tsukiokaRequestFlag(request) {
  if (!request || !Object.hasOwn(requests, request.memory)) return null;
  const { firstMenuId, status } = request;
  if (firstMenuId !== null && !menus.includes(firstMenuId)) return null;
  if (status !== 'failed') {
    if (!firstMenuId) return null;
    const expected = missedFirst(requests[request.memory], firstMenuId) ? 'missed' : 'fulfilled';
    if (status !== expected) return null;
  }
  return `${resultPrefix}${status}:${firstMenuId ?? 'none'}`;
}

export function savedTsukiokaRequest(flagIds) {
  const memory = readTsukiokaVisit(flagIds);
  if (!memory) return null;
  const results = new Set(flagIds.filter(flag => typeof flag === 'string' && flag.startsWith(resultPrefix)));
  if (results.size !== 1) return null;
  const [flag] = results;
  const [status, first] = flag.slice(resultPrefix.length).split(':');
  const request = { memory, ...requests[memory], firstMenuId: first === 'none' ? null : first, status };
  return tsukiokaRequestFlag(request) === flag ? request : null;
}
