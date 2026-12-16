// 공유 주문도 실제 받은 손님 앞에만 놓는다. 수령자가 없는 구버전 저장은 좌석 순서를 쓴다.

export function seatShareIndex(seats, seat) {
  if (!seat?.orderId) return 0;
  const sharing = (seats ?? [])
    .filter((item) => item.orderId === seat.orderId)
    .map((item) => item.seatId)
    .sort();
  return Math.max(0, sharing.indexOf(seat.seatId));
}

export function seatHasServedMenu(view, seat, menuId) {
  const order = view?.orders?.find((item) => item.orderId === seat?.orderId);
  if (!order) return false;
  const served = order.lines.reduce((count, line) => count + (line.menuId === menuId ? line.served : 0), 0);
  if (!served) return false;
  const receipts = (view.serviceHistory ?? []).filter((entry) => entry.orderId === order.orderId
    && entry.menuId === menuId && entry.customerId);
  if (receipts.some((entry) => entry.customerId === seat.customerId)) return true;

  // 구버전 저장을 이어서 플레이하면 일부 수량에만 수령자가 있다.
  const unknown = served - receipts.length;
  if (unknown <= 0) return false;
  const unassigned = view.seats?.filter((candidate) => !receipts.some(
    (entry) => entry.customerId === candidate.customerId,
  ));
  return seatShareIndex(unassigned, seat) < unknown;
}

// 공동 주문은 말풍선에 보이는 가장 짧은 대기 시간을 기준으로 삼는다. 두 사람의 회복량을 합치지 않는다.
export function waitRecoveryLabel(orderId, before, after) {
  const remaining = seats => Math.min(...seats
    .filter(seat => seat.orderId === orderId && Number.isFinite(seat.waitRemainingMs))
    .map(seat => seat.waitRemainingMs));
  const delta = remaining(after) - remaining(before);
  if (!Number.isFinite(delta) || delta <= 0) return '';
  return delta < 100 ? '대기 +0.1초 미만' : '대기 +' + Math.floor(delta / 100) / 10 + '초';
}

export function showWaitRecovery(seatId, label) {
  const bubble = document.querySelector(`.order-bubble[data-member-seat-ids~="${seatId}"]`);
  if (!bubble) return;
  bubble.querySelector('.order-recovery')?.remove();
  if (!label) return;
  const badge = document.createElement('span');
  badge.className = 'order-recovery';
  badge.setAttribute('aria-hidden', 'true'); // 같은 문구를 하단 상태 알림에서도 읽어 준다.
  badge.textContent = label;
  bubble.append(badge);
  setTimeout(() => badge.remove(), 1800);
}
