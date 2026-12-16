import { D1_ORDER_STATUS, seasoningMatches } from '../domain/businessDay/d1BusinessDay.js';

const ON_TICKET = new Set([
  D1_ORDER_STATUS.UNACCEPTED,
  D1_ORDER_STATUS.ACCEPTED,
  D1_ORDER_STATUS.PARTIAL,
  D1_ORDER_STATUS.GROUP_PENDING,
]);

// 주문을 공유하면 같은 행에 두 자리를 연결하고, 개별 주문은 한 장 안에서 각자의 행을 유지한다.
function groupTicket(id, seats, orders) {
  const orderIds = [...new Set(seats.map((seat) => seat.orderId))];
  const lines = [];
  let acceptedAtMs = null;
  for (const orderId of orderIds) {
    const order = orders.get(orderId);
    if (order.status === D1_ORDER_STATUS.UNACCEPTED || order.acceptedAtMs == null) continue;
    acceptedAtMs = Math.min(acceptedAtMs ?? Infinity, order.acceptedAtMs);
    const seatIds = seats.filter((seat) => seat.orderId === orderId).map((seat) => seat.seatId);
    for (const line of order.lines) {
      if (line.remaining <= 0) continue;
      lines.push({
        orderId, seatIds, menuId: line.menuId, menuLabel: line.menuLabel, seasoning: line.seasoning,
        quantity: line.quantity, served: line.served, remaining: line.remaining,
        ready: 0, qualities: [], selected: false, selectedQuality: null,
      });
    }
  }
  const closest = seats.filter((seat) => seat.waitRemainingMs != null)
    .sort((a, b) => a.waitRemainingMs - b.waitRemainingMs)[0];
  const status = seats.some((seat) => seat.phase === 'waiting') ? 'waiting'
    : seats.some((seat) => seat.phase === 'thinking') ? 'thinking' : 'ordering';
  return {
    id, groupId: seats[0].groupId, orderIds, seatIds: seats.map((seat) => seat.seatId), seats,
    shared: seats.length > 1 && orderIds.length === 1,
    status, acceptedAtMs,
    waitRemainingMs: closest?.waitRemainingMs ?? null,
    waitRatio: closest?.waitRatio ?? 1,
    urgent: closest?.urgent ?? false,
    lines,
  };
}

// 선택품부터 접수 순서대로 한 번씩만 센다. 이 계산은 선반을 변경하거나 제공 대상을 예약하지 않는다.
function countReady(tickets, items, selectedId) {
  const stock = new Map();
  const selected = items.find((item) => item.id === selectedId);
  if (selected) stock.set(selected.id, selected);
  // 실패품은 선택한 한 개만 낼 수 있다. 나머지는 다시 만든 정상품을 먼저 센다.
  if (selected && selected.quality !== 'Fail') {
    for (const item of items) {
      if (item.menuId === selected.menuId && item.seasoning === selected.seasoning
        && item.quality === selected.quality) stock.set(item.id, item);
    }
  }
  for (const item of items) if (item.quality !== 'Fail') stock.set(item.id, item);
  for (const item of items) if (item.quality === 'Fail') stock.set(item.id, item);
  for (const ticket of tickets) {
    for (const line of ticket.lines) {
      const counts = new Map();
      for (const [id, item] of stock) {
        if (!id || item.menuId !== line.menuId || !seasoningMatches(line, item.seasoning ?? 'none')) continue;
        stock.delete(id);
        const quality = item.quality ?? null;
        counts.set(quality, (counts.get(quality) ?? 0) + 1);
        if (id === selectedId) {
          line.selected = true;
          line.selectedQuality = quality;
        }
        line.ready += 1;
        if (line.ready === line.remaining) break;
      }
      line.qualities = Array.from(counts, ([quality, count]) => ({ quality, count }));
    }
  }
}

export function buildOrderTickets(view, items = [], selectedId = null) {
  const orders = new Map((view?.orders ?? []).map((order) => [order.orderId, order]));
  const groups = new Map();
  for (const seat of view?.seats ?? []) {
    if (!seat.occupied || !ON_TICKET.has(orders.get(seat.orderId)?.status)) continue;
    const id = seat.groupId ?? seat.orderId;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(seat);
  }

  const tickets = [];
  for (const [id, seats] of groups) {
    if (seats.every((seat) => seat.phase === 'done')) continue;
    tickets.push(groupTicket(id, seats, orders));
  }
  tickets.sort((a, b) => (a.acceptedAtMs ?? Number.MAX_SAFE_INTEGER) - (b.acceptedAtMs ?? Number.MAX_SAFE_INTEGER));
  countReady(tickets, items, selectedId);
  return tickets;
}
